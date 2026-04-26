"use client";

import React, { useState } from "react";
import type { AgentLog } from "@/types/agent";

const AGENT_BADGE: Record<string, string> = {
  maintenance: "bg-[#f59e0b]/15 text-[#fbbf24] border-[#f59e0b]/30",
  production: "bg-[#3b82f6]/15 text-[#93c5fd] border-[#3b82f6]/30",
  supply_chain: "bg-[#00d4ff]/15 text-[#67e8f9] border-[#00d4ff]/30",
  orchestrator: "bg-[#a855f7]/15 text-[#d8b4fe] border-[#a855f7]/30",
  supervisor: "bg-[#ef4444]/15 text-[#fca5a5] border-[#ef4444]/30",
};

function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function AgentLogItem({ log }: { log: AgentLog }) {
  const [expanded, setExpanded] = useState(false);
  const trace = log.reasoningTrace || "";
  const isLong = trace.length > 120;
  const visible = expanded || !isLong ? trace : `${trace.slice(0, 120)}…`;
  // FIX: Always render parsed action pills, showing full list when expanded.
  const visibleActions = expanded ? log.actionsTaken : log.actionsTaken.slice(0, 3);
  const badgeCls = AGENT_BADGE[log.agentType] ?? "bg-[#5a6475]/15 text-[#9ca3af] border-[#5a6475]/30";

  return (
    <div
      className="rounded-md border border-[#1e2530] bg-[#1a1f28] p-3"
      style={{ animation: "ba-fade-up 0.3s ease-out both" }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badgeCls}`}
        >
          {log.agentType || "unknown"}
        </span>
        <span className="font-mono text-[10px] text-[#5a6475]">
          {relativeTime(log.timestamp)}
        </span>
      </div>

      <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#e8edf2]">
        {visible || "—"}
      </p>

      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1.5 text-[10px] uppercase tracking-wider text-[#00d4ff] hover:text-[#67e8f9]"
        >
          {expanded ? "Collapse" : "Expand"}
        </button>
      )}

      {visibleActions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {visibleActions.map((a, i) => (
            <span
              key={i}
              className="rounded border border-[#1e2530] bg-[#0d0f12] px-1.5 py-0.5 font-mono text-[10px] text-[#9ca3af]"
            >
              {a}
            </span>
          ))}
          {!expanded && log.actionsTaken.length > visibleActions.length && (
            <span className="rounded border border-[#1e2530] bg-[#0d0f12] px-1.5 py-0.5 font-mono text-[10px] text-[#5a6475]">
              +{log.actionsTaken.length - visibleActions.length}
            </span>
          )}
        </div>
      )}

      {log.incidentId && (
        <p className="mt-2 font-mono text-[9px] text-[#5a6475]">
          incident · {log.incidentId}
        </p>
      )}
    </div>
  );
}
