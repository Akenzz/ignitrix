"use client";

import type { AgentLog } from "@/types/agent";

type Props = { log: AgentLog };

const AGENT_COLOR: Record<string, string> = {
  maintenance:  "#f80",
  production:   "#8ff",
  supply_chain: "#f8f",
  orchestrator: "#ff8",
  supervisor:   "#f44",
};

export default function AgentLogItem({ log }: Props) {
  const time = new Date(log.timestamp).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const agentColor = AGENT_COLOR[log.agent_type] ?? "#eee";

  return (
    <div
      style={{
        border: "1px solid #2a2a2a",
        borderLeft: `3px solid ${agentColor}`,
        borderRadius: 4,
        padding: "10px 14px",
        marginBottom: 10,
        backgroundColor: "#111",
      }}
    >
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
        }}
      >
        <strong
          style={{
            textTransform: "uppercase",
            letterSpacing: 1,
            fontSize: 12,
            color: agentColor,
          }}
        >
          {log.agent_type}
        </strong>
        <span style={{ fontSize: 11, color: "#555" }}>
          {time} · INC {log.incident_id}
        </span>
      </div>

      {/* ── Reasoning trace ───────────────────────────────────────────────── */}
      <div style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 10, color: "#555", marginBottom: 4, letterSpacing: 1 }}>
          REASONING
        </div>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "#bbb" }}>
          {log.reasoning_trace.map((step, i) => (
            <li key={i} style={{ marginBottom: 3, lineHeight: 1.4 }}>
              {step}
            </li>
          ))}
        </ol>
      </div>

      {/* ── Actions taken ─────────────────────────────────────────────────── */}
      <div>
        <div style={{ fontSize: 10, color: "#555", marginBottom: 4, letterSpacing: 1 }}>
          ACTIONS TAKEN
        </div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "#8ff" }}>
          {log.actions_taken.map((action, i) => (
            <li key={i} style={{ marginBottom: 3, lineHeight: 1.4 }}>
              {action}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}