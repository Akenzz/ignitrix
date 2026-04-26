"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/store/useStore";
import { appendAgentLog } from "@/store/actions/agentActions";
import type { AgentType } from "@/types/agent";

interface ThoughtPrompt {
  agentType: AgentType;
  topic: string;
  prompt: string;
}

const PAUSE_BETWEEN_THOUGHTS_MS = 2000;

// Rotate through different focal points so the stream feels alive instead of
// repeating the same observation.
const TOPIC_ROTATION = [
  "fleet_health",
  "anomaly_watch",
  "production_risk",
  "supply_chain",
  "recent_action",
  "cascade_check",
] as const;
type Topic = (typeof TOPIC_ROTATION)[number];

const TOPIC_TO_AGENT: Record<Topic, AgentType> = {
  fleet_health: "orchestrator",
  anomaly_watch: "maintenance",
  production_risk: "production",
  supply_chain: "supply_chain",
  recent_action: "supervisor",
  cascade_check: "orchestrator",
};

const TOPIC_PROMPTS: Record<Topic, string> = {
  fleet_health:
    "Sweep the fleet. Note which machines are healthy and which are slipping. One sentence on the trend, one sentence on what you would watch next.",
  anomaly_watch:
    "Look at the lowest-health machine. Hypothesise what's causing the drift (vibration, torque, temp, axis). Decide whether to dispatch the maintenance agent.",
  production_risk:
    "Look at active jobs on the worst-performing machines. Reason about scrap risk and decide if any job should be paused or reassigned.",
  supply_chain:
    "Look at the danger-zone SKUs. Reason about which one has lead time exceeding days remaining and decide whether to issue an emergency PO.",
  recent_action:
    "Reflect on the last action you committed. State whether the outcome is tracking your expectation and what you'd do differently next cycle.",
  cascade_check:
    "Check whether equipment + production + supply-chain risks are converging on the same machine or job. If yes, declare a cascade and call out which agent to run first.",
};

interface FleetSnapshot {
  machineCount: number;
  avgHealthPct: number;
  worst: { id: string; healthPct: number; alert: string } | null;
  best: { id: string; healthPct: number } | null;
  dangerSkus: string[];
  openIncidents: number;
  lastAgentAction: string | null;
}

function snapshotFleet(): FleetSnapshot {
  const state = useStore.getState();
  const readings = state.sensorReadings;
  const machineEntries = state.machines.map((m) => {
    const reading = readings[m.machineId];
    const health = reading?.healthScore ?? m.healthScore ?? 0.75;
    const alert = reading?.alertLevel ?? "normal";
    return { id: m.machineId, health, alert };
  });
  machineEntries.sort((a, b) => a.health - b.health);
  const worst = machineEntries[0] ?? null;
  const best = machineEntries[machineEntries.length - 1] ?? null;
  const avg =
    machineEntries.length > 0
      ? machineEntries.reduce((s, m) => s + m.health, 0) / machineEntries.length
      : 0;

  const lastLog = state.agentLogs[state.agentLogs.length - 1];

  return {
    machineCount: machineEntries.length,
    avgHealthPct: Math.round(avg * 100),
    worst: worst
      ? { id: worst.id, healthPct: Math.round(worst.health * 100), alert: worst.alert }
      : null,
    best: best ? { id: best.id, healthPct: Math.round(best.health * 100) } : null,
    dangerSkus: state.inventory.filter((i) => i.dangerZone).map((i) => i.skuId),
    openIncidents: state.incidents.filter((i) => i.status === "open").length,
    lastAgentAction: lastLog
      ? `${lastLog.agentType}: ${lastLog.actionsTaken.slice(0, 3).join(", ")}`
      : null,
  };
}

function buildContext(snap: FleetSnapshot): string {
  const lines = [
    `${snap.machineCount} machines, avg health ${snap.avgHealthPct}%`,
  ];
  if (snap.worst) {
    lines.push(`worst: ${snap.worst.id} at ${snap.worst.healthPct}% (${snap.worst.alert})`);
  }
  if (snap.best) {
    lines.push(`best: ${snap.best.id} at ${snap.best.healthPct}%`);
  }
  lines.push(`open incidents: ${snap.openIncidents}`);
  lines.push(
    snap.dangerSkus.length > 0
      ? `danger SKUs: ${snap.dangerSkus.join(", ")}`
      : "no SKUs in danger zone",
  );
  if (snap.lastAgentAction) {
    lines.push(`last agent action: ${snap.lastAgentAction}`);
  }
  return lines.join(" | ");
}

function pickNextPrompt(index: number): ThoughtPrompt {
  const topic = TOPIC_ROTATION[index % TOPIC_ROTATION.length];
  return {
    agentType: TOPIC_TO_AGENT[topic],
    topic,
    prompt: TOPIC_PROMPTS[topic],
  };
}

interface ParsedDelta {
  content?: string;
  done?: boolean;
}

function parseSseChunk(chunk: string): ParsedDelta[] {
  const out: ParsedDelta[] = [];
  for (const rawLine of chunk.split("\n")) {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trim();
    if (!payload) continue;
    if (payload === "[DONE]") {
      out.push({ done: true });
      continue;
    }
    try {
      const parsed = JSON.parse(payload) as {
        choices?: { delta?: { content?: string } }[];
      };
      const content = parsed.choices?.[0]?.delta?.content;
      if (content) out.push({ content });
    } catch {
      // ignore malformed frame
    }
  }
  return out;
}

export interface AgentThinkingState {
  agentType: AgentType;
  topic: string;
  text: string;
  streaming: boolean;
}

const INITIAL_STATE: AgentThinkingState = {
  agentType: "orchestrator",
  topic: "fleet_health",
  text: "",
  streaming: false,
};

export function useAgentThinking(): AgentThinkingState {
  const [state, setState] = useState<AgentThinkingState>(INITIAL_STATE);
  const cancelledRef = useRef(false);
  const indexRef = useRef(0);

  useEffect(() => {
    cancelledRef.current = false;

    const runOne = async () => {
      const prompt = pickNextPrompt(indexRef.current);
      indexRef.current += 1;

      const snap = snapshotFleet();
      const context = buildContext(snap);

      setState({
        agentType: prompt.agentType,
        topic: prompt.topic,
        text: "",
        streaming: true,
      });

      let response: Response;
      try {
        response = await fetch("/api/agent-thinking", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: prompt.prompt, context }),
        });
      } catch {
        // network blip — back off and try again
        return;
      }
      if (!response.ok || !response.body) return;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let done = false;

      while (!done) {
        if (cancelledRef.current) {
          await reader.cancel().catch(() => undefined);
          return;
        }
        const { value, done: streamDone } = await reader.read();
        if (streamDone) break;
        buffer += decoder.decode(value, { stream: true });

        let separatorIdx = buffer.indexOf("\n\n");
        while (separatorIdx !== -1) {
          const frame = buffer.slice(0, separatorIdx);
          buffer = buffer.slice(separatorIdx + 2);
          const deltas = parseSseChunk(frame);
          for (const delta of deltas) {
            if (delta.done) {
              done = true;
              break;
            }
            if (delta.content) {
              accumulated += delta.content;
              setState({
                agentType: prompt.agentType,
                topic: prompt.topic,
                text: accumulated,
                streaming: true,
              });
            }
          }
          if (done) break;
          separatorIdx = buffer.indexOf("\n\n");
        }
      }

      if (cancelledRef.current) return;

      // Snapshot the completed thought into the agent log.
      const finalText = accumulated.trim();
      if (finalText.length > 0) {
        appendAgentLog({
          agentType: prompt.agentType,
          reasoningTrace: finalText,
          actionsTaken: [`topic:${prompt.topic}`, "llm:llama-3.3-70b-versatile"],
          incidentId: "",
          timestamp: new Date().toISOString(),
        });
      }
      setState({
        agentType: prompt.agentType,
        topic: prompt.topic,
        text: finalText,
        streaming: false,
      });
    };

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const loop = async () => {
      while (!cancelledRef.current) {
        try {
          await runOne();
        } catch {
          // swallow and continue the loop
        }
        if (cancelledRef.current) break;
        await new Promise<void>((resolve) => {
          timeoutId = setTimeout(resolve, PAUSE_BETWEEN_THOUGHTS_MS);
        });
      }
    };

    void loop();

    return () => {
      cancelledRef.current = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  return state;
}
