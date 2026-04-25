"use client";

import { useStore } from "@/store/useStore";
import AgentLogItem from "@/components/agents/AgentLogItem";

export default function AgentLogPanel() {
  const logs = useStore((s) => s.logs);

  return (
    <div>
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 15, letterSpacing: 1 }}>
          AGENT REASONING LOGS
        </h2>
        <span style={{ fontSize: 12, color: "#555" }}>
          {logs.length} {logs.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {/* ── Log list ──────────────────────────────────────────────────────── */}
      {logs.length === 0 ? (
        <div
          style={{
            border: "1px solid #1a1a1a",
            borderRadius: 4,
            padding: "20px",
            textAlign: "center",
            color: "#444",
            fontSize: 13,
          }}
        >
          No agent activity yet. Waiting for WebSocket events…
        </div>
      ) : (
        // Logs are already newest-first via prependLog in store
        // No reversal needed here
        <div
          style={{
            maxHeight: 520,
            overflowY: "auto",
            paddingRight: 4,
          }}
        >
          {logs.map((log) => (
            // incident_id + timestamp = stable unique key safe for prepend pattern
            <AgentLogItem
              key={`${log.incident_id}-${log.timestamp}`}
              log={log}
            />
          ))}
        </div>
      )}
    </div>
  );
}