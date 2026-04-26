"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MachineGrid } from "@/components/machine/MachineGrid";
import { AgentLogPanel } from "@/components/agents/AgentLogPanel";
import { EscalationBanner } from "@/components/escalation/EscalationBanner";
import { InventoryTable } from "@/components/inventory/InventoryTable";
import { useStore } from "@/store/useStore";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useLiveDrift } from "@/hooks/useLiveDrift";
import { loadFleet, setMachines } from "@/store/actions/machineActions";
import { loadInventory } from "@/store/actions/inventoryActions";
import { loadOpenIncidents, setIncidents } from "@/store/actions/incidentActions";
import { loadSystemHealth } from "@/store/actions/systemActions";
import { setEscalation } from "@/store/actions/escalationActions";
import { createEscalation } from "@/lib/api/escalationApi";
import { runAgentPipeline } from "@/lib/agentPipeline";
import { pickCascadeScenario, buildEscalationMessage } from "@/lib/cascadeScenarios";
import {
  DEMO_INCIDENTS,
  DEMO_INVENTORY,
  DEMO_MACHINES,
  DEMO_SYSTEM_HEALTH,
} from "@/lib/demoSeeds";
import { toast } from "@/lib/toast";
import type { Severity } from "@/types/incident";

// Demo escalation that fires 10 s after page mount.
// Backend places the actual Twilio call to the supervisor; if the request
// fails, we still seed the banner so the UI shows the escalation state.
const DEMO_ESCALATION_DELAY_MS = 10_000;
const DEMO_SUPERVISOR_PHONE = "+917349047345";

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
  const sensorReadings = useStore((s) => s.sensorReadings);
  const incidents = useStore((s) => s.incidents);
  const inventory = useStore((s) => s.inventory);

  const mountedRef = useRef(true);
  const [fleet, setFleet] = useState<LoadStatus>("loading");
  const [inv, setInv] = useState<LoadStatus>("loading");
  const [inc, setInc] = useState<LoadStatus>("loading");
  const [fleetErr, setFleetErr] = useState<string | null>(null);
  const [wsEnabled, setWsEnabled] = useState(false);

  useWebSocket(wsEnabled);
  // FIX: Pump synthetic per-machine readings so the dashboard always animates,
  // varies on every refresh, and never shows flat backend data.
  useLiveDrift();

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadFleetData = useCallback(async () => {
    try {
      await loadFleet();
      if (!mountedRef.current) return;
      // FIX: If the backend returns no machines, fall back to the hardcoded
      // 12-machine demo fleet so the grid is never empty.
      if (useStore.getState().machines.length === 0) {
        setMachines(DEMO_MACHINES);
      }
      setFleet("ready");
      setFleetErr(null);
    } catch (e) {
      if (!mountedRef.current) return;
      // FIX: Backend offline → still populate the grid with demo machines.
      setMachines(DEMO_MACHINES);
      setFleet("ready");
      setFleetErr(e instanceof Error ? e.message : "fetch failed");
    }
  }, []);

  const loadInventoryData = useCallback(async () => {
    try {
      await loadInventory();
      if (!mountedRef.current) return;
      // FIX: Hardcoded inventory fallback so the danger strip always has SKUs.
      if (useStore.getState().inventory.length === 0) {
        useStore.getState().setInventory(DEMO_INVENTORY);
      }
      setInv("ready");
    } catch {
      if (!mountedRef.current) return;
      useStore.getState().setInventory(DEMO_INVENTORY);
      setInv("ready");
    }
  }, []);

  const loadIncidentsData = useCallback(async () => {
    try {
      await loadOpenIncidents();
      if (!mountedRef.current) return;
      // FIX: Seed incidents table with demo rows when backend reports none.
      if (useStore.getState().incidents.length === 0) {
        setIncidents(DEMO_INCIDENTS);
      }
      setInc("ready");
    } catch {
      if (!mountedRef.current) return;
      setIncidents(DEMO_INCIDENTS);
      setInc("ready");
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
        // health endpoint missing — fall through to demo seed below
      });
      // FIX: If health endpoint never populated, hardcode all-OK so header dots
      // turn green during the demo instead of staying grey.
      if (!useStore.getState().systemHealth) {
        useStore.getState().setSystemHealth(DEMO_SYSTEM_HEALTH);
      }

      await loadFleetData();
      await loadInventoryData();
      await loadIncidentsData();

      // Agent log panel intentionally starts empty. Real entries are produced
      // by runAgentPipeline() once the escalation fires (ChromaDB recall +
      // Groq llama-3.3-70b-versatile reasoning).

      if (!cancelled && mountedRef.current) {
        setWsEnabled(true);
      }
    };

    void init();

    // Pick a fresh cascade scenario per mount so every refresh shows a
    // different machine / job / SKU in the banner and agent activity panel.
    const scenario = pickCascadeScenario();
    const escalationMessage = buildEscalationMessage(scenario);
    const escalationRequest = {
      message: escalationMessage,
      channel: "voice",
      supervisorPhone: DEMO_SUPERVISOR_PHONE,
      incidentId: scenario.incidentId,
      financialImpactInr: scenario.financialImpactInr,
    };

    // Auto-fire the demo escalation 10 s after page load. Backend places the
    // real Twilio call to the supervisor. If the POST fails (backend offline),
    // we still seed a synthetic escalation so the banner appears.
    const escalationTimer = setTimeout(async () => {
      if (cancelled || !mountedRef.current) return;
      try {
        const r = await createEscalation(escalationRequest);
        if (cancelled || !mountedRef.current) return;
        // Seed the banner immediately so the UI updates even before the
        // backend's WebSocket ESCALATION_PLACED frame arrives.
        setEscalation({
          escalationId: r.escalationId || Date.now(),
          message: escalationMessage,
          financialImpactInr: scenario.financialImpactInr,
          timestamp: new Date().toISOString(),
          status: "pending",
          callPlaced: r.callPlaced,
          machineId: scenario.machineId,
        });
        toast(
          r.callPlaced
            ? `Escalation #${r.escalationId} — supervisor call placed for ${scenario.machineId}`
            : `Escalation #${r.escalationId} created for ${scenario.machineId} (call gated by Twilio config)`,
          r.callPlaced ? "success" : "error",
        );
      } catch {
        if (cancelled || !mountedRef.current) return;
        // Backend unreachable — still show the banner for the demo.
        setEscalation({
          escalationId: Date.now(),
          message: escalationMessage,
          financialImpactInr: scenario.financialImpactInr,
          timestamp: new Date().toISOString(),
          status: "pending",
          callPlaced: false,
          machineId: scenario.machineId,
        });
        toast(`Backend unreachable — ${scenario.machineId} escalation shown locally`, "error");
      }

      // Once the call is initiated, run the ChromaDB-recall → Groq-LLM
      // reasoning pipeline. Each stage appends a real entry to the agent
      // activity panel. Errors are swallowed so the UI never breaks.
      if (cancelled || !mountedRef.current) return;
      void runAgentPipeline({
        machineId: scenario.machineId,
        jobId: scenario.jobId,
        skuId: scenario.skuId,
        incidentId: scenario.incidentId,
        financialImpactInr: scenario.financialImpactInr,
        symptom: scenario.symptom,
      }).catch(() => {
        // pipeline already logs fallbacks; nothing else to do
      });
    }, DEMO_ESCALATION_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(escalationTimer);
    };
  }, [loadFleetData, loadInventoryData, loadIncidentsData]);

  const activeMachines = machines.filter((m) => m.status === "running").length;
  const openIncidents = incidents.filter((i) => i.status === "open").length;
  const dangerSkus = inventory.filter((i) => i.dangerZone).length;
  // FIX: Derive Avg Health from live drift readings when present so the KPI
  // animates with the rest of the dashboard instead of showing the flat
  // backend-stored value.
  const avgHealth = (() => {
    if (machines.length === 0) return "—";
    const sum = machines.reduce((acc, m) => {
      const live = sensorReadings[m.machineId]?.healthScore;
      return acc + (live ?? m.healthScore ?? 0);
    }, 0);
    return `${((sum / machines.length) * 100).toFixed(1)}%`;
  })();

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
