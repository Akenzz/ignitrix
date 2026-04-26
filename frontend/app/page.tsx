"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MachineGrid } from "@/components/machine/MachineGrid";
import { AgentLogPanel } from "@/components/agents/AgentLogPanel";
import { EscalationBanner } from "@/components/escalation/EscalationBanner";
import { InventoryTable } from "@/components/inventory/InventoryTable";
import { useStore } from "@/store/useStore";
import { useWebSocket } from "@/hooks/useWebSocket";
import { loadFleet } from "@/store/actions/machineActions";
import { loadInventory } from "@/store/actions/inventoryActions";
import { loadOpenIncidents } from "@/store/actions/incidentActions";
import { loadSystemHealth } from "@/store/actions/systemActions";
import type { Severity } from "@/types/incident";

type LoadStatus = "loading" | "ready" | "error";

interface KpiProps {
  label: string;
  value: string;
  status: LoadStatus;
  onRetry?: () => void;
  accent?: string;
}

function KpiCard({ label, value, status, onRetry, accent }: KpiProps) {
  let display: React.ReactNode;
  if (status === "loading") display = <span className="text-[#5a6475]">—</span>;
  else if (status === "error")
    display = (
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md border border-[#ef4444]/40 bg-[#ef4444]/10 px-2 py-0.5 text-xs text-[#fca5a5] hover:bg-[#ef4444]/20"
      >
        ERR · Retry
      </button>
    );
  else display = value;

  return (
    <div className="rounded-xl border border-[#1e2530] bg-[#13171d] p-4">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#5a6475]">
        {label}
      </p>
      <p
        className="mt-2 font-mono text-2xl font-semibold"
        style={{ color: accent ?? "#e8edf2" }}
      >
        {display}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const machines = useStore((s) => s.machines);
  const incidents = useStore((s) => s.incidents);
  const inventory = useStore((s) => s.inventory);

  const mountedRef = useRef(true);
  const [fleet, setFleet] = useState<LoadStatus>("loading");
  const [inv, setInv] = useState<LoadStatus>("loading");
  const [inc, setInc] = useState<LoadStatus>("loading");
  const [fleetErr, setFleetErr] = useState<string | null>(null);
  const [wsEnabled, setWsEnabled] = useState(false);

  useWebSocket(wsEnabled);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadFleetData = useCallback(async () => {
    try {
      await loadFleet();
      if (!mountedRef.current) return;
      setFleet("ready");
      setFleetErr(null);
    } catch (e) {
      if (!mountedRef.current) return;
      setFleet("error");
      setFleetErr(e instanceof Error ? e.message : "fetch failed");
    }
  }, []);

  const loadInventoryData = useCallback(async () => {
    try {
      await loadInventory();
      if (!mountedRef.current) return;
      setInv("ready");
    } catch {
      if (!mountedRef.current) return;
      setInv("error");
    }
  }, []);

  const loadIncidentsData = useCallback(async () => {
    try {
      await loadOpenIncidents();
      if (!mountedRef.current) return;
      setInc("ready");
    } catch {
      if (!mountedRef.current) return;
      setInc("error");
    }
  }, []);

  const doLoadFleet = useCallback(() => {
    setFleet("loading");
    setFleetErr(null);
    void loadFleetData();
  }, [loadFleetData]);

  const doLoadInventory = useCallback(() => {
    setInv("loading");
    void loadInventoryData();
  }, [loadInventoryData]);

  const doLoadIncidents = useCallback(() => {
    setInc("loading");
    void loadIncidentsData();
  }, [loadIncidentsData]);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      // FIX: Enforce initialization order: health -> fleet -> inventory -> incidents -> websocket.
      await loadSystemHealth().catch(() => {
        // health is optional; UI will show grey dots
      });
      await loadFleetData();
      await loadInventoryData();
      await loadIncidentsData();

      if (!cancelled && mountedRef.current) {
        setWsEnabled(true);
      }
    };

    void init();

    return () => {
      cancelled = true;
    };
  }, [loadFleetData, loadInventoryData, loadIncidentsData]);

  const activeMachines = machines.filter((m) => m.status === "running").length;
  const openIncidents = incidents.filter((i) => i.status === "open").length;
  const dangerSkus = inventory.filter((i) => i.dangerZone).length;
  const avgHealth =
    machines.length > 0
      ? `${(
          (machines.reduce((s, m) => s + (m.healthScore ?? 0), 0) /
            machines.length) *
          100
        ).toFixed(1)}%`
      : "—";

  return (
    <DashboardLayout>
      <div id="dashboard" className="space-y-5">
        <EscalationBanner />

        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiCard
            label="Active Machines"
            value={String(activeMachines)}
            status={fleet}
            onRetry={doLoadFleet}
            accent="#22c55e"
          />
          <KpiCard
            label="Open Incidents"
            value={String(openIncidents)}
            status={inc}
            onRetry={doLoadIncidents}
            accent={openIncidents > 0 ? "#ef4444" : "#e8edf2"}
          />
          <KpiCard
            label="Danger SKUs"
            value={String(dangerSkus)}
            status={inv}
            onRetry={doLoadInventory}
            accent={dangerSkus > 0 ? "#f59e0b" : "#e8edf2"}
          />
          <KpiCard
            label="Avg Health"
            value={avgHealth}
            status={fleet}
            onRetry={doLoadFleet}
            accent="#00d4ff"
          />
        </section>

        <div className="grid gap-5 lg:grid-cols-3">
          <section id="machines" className="lg:col-span-2">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-[#5a6475]">
                Machine Fleet
              </h2>
              <span className="font-mono text-[10px] text-[#5a6475]">
                {machines.length} units
              </span>
            </div>
            <MachineGrid loading={fleet === "loading"} error={fleetErr} />
          </section>

          <div className="lg:col-span-1">
            <AgentLogPanel />
          </div>
        </div>

        <InventoryTable variant="danger-strip" />

        <section id="incidents">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#5a6475]">
              Open Incidents
            </h2>
            <span className="font-mono text-[10px] text-[#5a6475]">
              {openIncidents} open
            </span>
          </div>
          {inc === "loading" && incidents.length === 0 ? (
            <div className="h-24 animate-pulse rounded-xl border border-[#1e2530] bg-[#13171d]" />
          ) : inc === "error" && incidents.length === 0 ? (
            <div className="flex items-center justify-between rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/5 p-4 text-xs text-[#fca5a5]">
              Failed to load incidents.
              <button
                type="button"
                onClick={doLoadIncidents}
                className="rounded-md border border-[#ef4444]/40 bg-[#ef4444]/10 px-2 py-1 text-xs text-[#fca5a5] hover:bg-[#ef4444]/20"
              >
                Retry
              </button>
            </div>
          ) : incidents.length === 0 ? (
            <div className="rounded-xl border border-[#1e2530] bg-[#13171d] p-6 text-center text-xs text-[#5a6475]">
              No open incidents.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#1e2530] bg-[#13171d]">
              <table className="w-full text-sm">
                <thead className="border-b border-[#1e2530] text-[10px] uppercase tracking-wider text-[#5a6475]">
                  <tr>
                    <th className="px-4 py-2 text-left">ID</th>
                    <th className="px-4 py-2 text-left">Type</th>
                    <th className="px-4 py-2 text-left">Machine</th>
                    <th className="px-4 py-2 text-left">Severity</th>
                    <th className="px-4 py-2 text-left">Agent</th>
                    <th className="px-4 py-2 text-right">Impact</th>
                  </tr>
                </thead>
                <tbody>
                  {incidents
                    .filter((i) => i.status === "open")
                    .map((i) => (
                      <tr key={i.incidentId} className="border-b border-[#1e2530]/60 last:border-0">
                        <td className="px-4 py-2 font-mono text-[11px] text-[#e8edf2]">
                          {/* FIX: Render fallback for missing IDs instead of blank/undefined output. */}
                          {i.incidentId || "—"}
                        </td>
                        <td className="px-4 py-2 text-[12px] text-[#e8edf2]">{i.type || "—"}</td>
                        <td className="px-4 py-2 font-mono text-[11px] text-[#9ca3af]">
                          {i.machineId || "—"}
                        </td>
                        <td className="px-4 py-2">
                          <SeverityPill severity={i.severity} />
                        </td>
                        <td className="px-4 py-2 text-[12px] text-[#9ca3af]">{i.agentType || "—"}</td>
                        <td className="px-4 py-2 text-right font-mono text-[12px] text-[#e8edf2]">
                          ₹{(i.financialImpactInr ?? 0).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}

function SeverityPill({ severity }: { severity: string }) {
  const styles: Record<Severity, string> = {
    critical: "bg-[#ef4444] text-white",
    high: "bg-[#f97316] text-white",
    medium: "bg-[#f59e0b] text-[#1f2937]",
    low: "bg-[#3b82f6] text-white",
  };
  const severityValue =
    severity === "critical" || severity === "high" || severity === "medium" || severity === "low"
      ? severity
      : null;
  return (
    <span
      // FIX: Use class-based severity styling instead of inline styles.
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        severityValue ? styles[severityValue] : "bg-[#5a6475] text-white"
      }`}
    >
      {severity || "—"}
    </span>
  );
}
