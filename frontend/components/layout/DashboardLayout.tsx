"use client";

import React, { useState } from "react";
import { useStore } from "@/store/useStore";
import { resetDemo } from "@/lib/api/systemApi";
import { loadFleet } from "@/store/actions/machineActions";
import { loadInventory } from "@/store/actions/inventoryActions";
import { loadOpenIncidents } from "@/store/actions/incidentActions";
import { clearEscalation } from "@/store/actions/escalationActions";
import { setAgentLogs } from "@/store/actions/agentActions";
import { toast } from "@/lib/toast";
import type { ServiceStatus } from "@/types/system";

const NAV = [
  { label: "Dashboard", href: "#dashboard" },
  { label: "Machines", href: "#machines" },
  { label: "Inventory", href: "#inventory" },
  { label: "Incidents", href: "#incidents" },
  { label: "Agent Logs", href: "#agent-logs" },
];

function dotColor(status: ServiceStatus | undefined): string {
  if (status === "ok") return "bg-[#22c55e]";
  if (status === "down") return "bg-[#ef4444]";
  return "bg-[#5a6475]";
}

function HealthDot({ label, status }: { label: string; status?: ServiceStatus }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-2 w-2 rounded-full ${dotColor(status)}`} />
      <span className="text-[10px] uppercase tracking-wide text-[#5a6475]">
        {label}
      </span>
    </span>
  );
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const systemHealth = useStore((s) => s.systemHealth);
  const wsConnected = useStore((s) => s.wsConnected);
  const [resetting, setResetting] = useState(false);

  async function onReset() {
    if (resetting) return;
    setResetting(true);
    try {
      const r = await resetDemo();
      clearEscalation();
      setAgentLogs([]);
      await Promise.allSettled([loadFleet(), loadInventory(), loadOpenIncidents()]);
      toast(
        `Demo reset · ${r.machines_reset} machines · ${r.incidents_resolved} incidents`,
        "success",
      );
    } catch {
      toast("Demo reset failed", "error");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-[#0d0f12] text-[#e8edf2]">
      <aside className="fixed inset-y-0 left-0 z-30 flex w-[220px] flex-col border-r border-[#1e2530] bg-[#0a0c10] px-4 py-5">
        <div className="mb-6 flex items-center gap-2 px-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#3b82f6] text-[11px] font-bold text-white">
            BA
          </div>
          <span className="text-sm font-semibold">BharatAuto</span>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map((n, idx) => (
            <a
              key={n.href}
              href={n.href}
              className={`rounded-md px-3 py-2 text-sm transition-colors hover:bg-[#13171d] ${
                idx === 0
                  ? "bg-[#13171d] text-[#e8edf2]"
                  : "text-[#5a6475] hover:text-[#e8edf2]"
              }`}
            >
              {n.label}
            </a>
          ))}
        </nav>
        <div className="mt-auto border-t border-[#1e2530] pt-3 text-[10px] uppercase tracking-wider text-[#5a6475]">
          ColdGuard · v1
        </div>
      </aside>

      <div className="ml-[220px] flex w-full flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#1e2530] bg-[#0d0f12]/90 px-6 py-3 backdrop-blur">
          <div className="flex items-center gap-2">
            <span className="text-base font-semibold tracking-tight">BharatAuto</span>
            <span className="text-xs text-[#5a6475]">ColdGuard</span>
          </div>

          <div className="flex items-center gap-4">
            <HealthDot label="Java" status={systemHealth?.java} />
            <HealthDot label="Python" status={systemHealth?.python} />
            <HealthDot label="Sim" status={systemHealth?.simulator} />
          </div>

          <div className="flex items-center gap-3">
            {wsConnected ? (
              <span className="flex items-center gap-1.5 rounded-full border border-[#00d4ff]/40 bg-[#00d4ff]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#00d4ff]">
                <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#00d4ff]" />
                {/* FIX: Match required websocket status labels exactly. */}
                LIVE
              </span>
            ) : (
              <span className="flex items-center gap-1.5 rounded-full border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#f59e0b]">
                <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#f59e0b]" />
                RECONNECTING
              </span>
            )}
            <button
              type="button"
              onClick={onReset}
              disabled={resetting}
              className="rounded-md border border-[#1e2530] bg-[#13171d] px-3 py-1.5 text-xs font-medium text-[#e8edf2] transition-colors hover:bg-[#1a1f28] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resetting ? "Resetting…" : "Demo Reset"}
            </button>
          </div>
        </header>

        <main className="flex-1 px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
