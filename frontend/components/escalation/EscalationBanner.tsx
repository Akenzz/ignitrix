"use client";

import React, { useEffect } from "react";
import { useStore } from "@/store/useStore";
import {
  clearEscalation,
  updateEscalationStatus,
} from "@/store/actions/escalationActions";
import { getEscalationStatus } from "@/lib/api/escalationApi";

function formatInr(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}

export function EscalationBanner() {
  const esc = useStore((s) => s.activeEscalation);
  const escalationId = esc?.escalationId;
  const escalationStatus = esc?.status;

  useEffect(() => {
    if (!escalationId || escalationStatus !== "pending") return;
    let cancelled = false;
    const id = escalationId;
    const tick = async () => {
      try {
        const r = await getEscalationStatus(id);
        if (cancelled) return;
        if (r.status === "approved" || r.status === "rejected") {
          updateEscalationStatus(id, r.status);
        }
      } catch {
        // best-effort poll
      }
    };
    // FIX: Poll immediately once, then continue every 10 seconds while pending.
    void tick();
    const interval = setInterval(tick, 10_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [escalationId, escalationStatus]);

  if (!esc) return null;

  const isCritical = esc.status === "pending" || esc.status === "rejected";
  const bg = isCritical
    ? "border-[#ef4444]/50 bg-gradient-to-r from-[#ef4444]/15 to-[#f97316]/10"
    : "border-[#22c55e]/50 bg-[#22c55e]/10";

  const machineRef = esc.machineId ? `· ${esc.machineId}` : "";
  const truncated =
    esc.message.length > 200 ? `${esc.message.slice(0, 200)}…` : esc.message;
  const dismissable = esc.status !== "pending";

  return (
    <div
      className={`mb-4 rounded-xl border ${bg} px-4 py-3 shadow-[0_0_24px_-8px_rgba(239,68,68,0.4)]`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="rounded-md bg-[#ef4444] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            Critical Alert
          </span>
          <div className="min-w-0">
            <p className="text-sm text-[#e8edf2]">
              {truncated}{" "}
              <span className="font-mono text-[10px] text-[#5a6475]">
                {machineRef}
              </span>
            </p>
            <p className="mt-1 font-mono text-[10px] text-[#5a6475]">
              esc · {esc.escalationId} · {new Date(esc.timestamp).toLocaleTimeString()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="font-mono text-base font-semibold text-[#e8edf2]">
              {formatInr(esc.financialImpactInr)}
            </p>
            <p className="text-[10px] text-[#5a6475]">
              {/* FIX: Keep status copy ASCII-safe and explicit. */}
              {esc.callPlaced ? "Call placed" : "Call pending"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => clearEscalation()}
            disabled={!dismissable}
            className="rounded-md border border-[#1e2530] bg-[#0d0f12]/60 px-2 py-1 text-xs text-[#e8edf2] hover:bg-[#0d0f12] disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Dismiss"
          >
            X
          </button>
        </div>
      </div>

      <div className="mt-3 border-t border-white/5 pt-2 text-xs">
        {esc.status === "pending" && (
          <span className="flex items-center gap-2 text-[#fbbf24]">
            <span
              className="inline-block h-2 w-2 rounded-full bg-[#f59e0b]"
              style={{ animation: "ba-pulse 1.2s ease-in-out infinite" }}
            />
            Awaiting supervisor response…
          </span>
        )}
        {esc.status === "approved" && (
          <span className="flex items-center gap-2 text-[#86efac]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#22c55e]" />
            Supervisor approved — executing actions
          </span>
        )}
        {esc.status === "rejected" && (
          <span className="flex items-center gap-2 text-[#fca5a5]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#ef4444]" />
            Supervisor rejected
          </span>
        )}
      </div>
    </div>
  );
}
