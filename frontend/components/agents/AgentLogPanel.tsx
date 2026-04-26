"use client";

import React, { useEffect, useRef } from "react";
import { useStore } from "@/store/useStore";
import { AgentLogItem } from "./AgentLogItem";

export function AgentLogPanel() {
  const logs = useStore((s) => s.agentLogs);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // FIX: Keep the viewport pinned to the newest log entry at the bottom.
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
        {logs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-12 text-xs text-[#5a6475]">
            <span
              className="inline-block h-2 w-2 rounded-full bg-[#5a6475]"
              style={{ animation: "ba-pulse 1.6s ease-in-out infinite" }}
            />
            Waiting for agent activity…
          </div>
        ) : (
          logs.map((log, i) => (
            <AgentLogItem key={`${log.timestamp}-${i}`} log={log} />
          ))
        )}
      </div>
    </section>
  );
}
