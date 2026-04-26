"use client";

import React, { useEffect, useRef } from "react";
import { useStore } from "@/store/useStore";
import { AgentLogItem } from "./AgentLogItem";
import { useAgentThinking } from "@/hooks/useAgentThinking";
import type { AgentType } from "@/types/agent";

const AGENT_BADGE: Record<AgentType, string> = {
  maintenance: "bg-[#f59e0b]/15 text-[#fbbf24] border-[#f59e0b]/30",
  production: "bg-[#3b82f6]/15 text-[#93c5fd] border-[#3b82f6]/30",
  supply_chain: "bg-[#00d4ff]/15 text-[#67e8f9] border-[#00d4ff]/30",
  orchestrator: "bg-[#a855f7]/15 text-[#d8b4fe] border-[#a855f7]/30",
  supervisor: "bg-[#ef4444]/15 text-[#fca5a5] border-[#ef4444]/30",
};

const TOPIC_LABEL: Record<string, string> = {
  fleet_health: "Fleet sweep",
  anomaly_watch: "Anomaly watch",
  production_risk: "Production risk",
  supply_chain: "Supply chain",
  recent_action: "Action review",
  cascade_check: "Cascade check",
};

function ThinkingPane() {
  const thinking = useAgentThinking();
  const text = thinking.text || (thinking.streaming ? "Thinking…" : "");
  const badge = AGENT_BADGE[thinking.agentType];
  const topicLabel = TOPIC_LABEL[thinking.topic] ?? thinking.topic;

  return (
    <div
      className="rounded-md border border-[#1e2530] bg-gradient-to-b from-[#1a1f28] to-[#13171d] p-3 shadow-[0_0_24px_-12px_rgba(168,85,247,0.5)]"
      aria-live="polite"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badge}`}
          >
            {thinking.agentType}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#5a6475]">
            {topicLabel}
          </span>
        </div>
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#a855f7]">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full bg-[#a855f7]"
            style={{
              animation: thinking.streaming
                ? "ba-pulse 0.9s ease-in-out infinite"
                : "ba-pulse 2s ease-in-out infinite",
            }}
          />
          {thinking.streaming ? "Thinking" : "Idle"}
        </span>
      </div>

      <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#e8edf2]">
        {text}
        {thinking.streaming && (
          <span
            aria-hidden
            className="ml-0.5 inline-block h-3 w-[2px] translate-y-0.5 bg-[#a855f7]"
            style={{ animation: "ba-cursor 0.9s steps(2) infinite" }}
          />
        )}
      </p>
    </div>
  );
}

export function AgentLogPanel() {
  const logs = useStore((s) => s.agentLogs);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs.length]);

  return (
    <section
      id="agent-logs"
      className="flex h-full max-h-[760px] flex-col rounded-xl border border-[#1e2530] bg-[#13171d]"
    >
      <header className="flex items-center justify-between border-b border-[#1e2530] px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-[#5a6475]">
          Agent Activity
        </h2>
        <span className="font-mono text-[10px] text-[#5a6475]">
          {logs.length} events
        </span>
      </header>

      <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-3">
        <ThinkingPane />
        {logs.map((log, i) => (
          <AgentLogItem key={`${log.timestamp}-${i}`} log={log} />
        ))}
      </div>
    </section>
  );
}
