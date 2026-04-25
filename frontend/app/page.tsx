"use client";

import { useEffect } from "react";
import { useStore } from "@/store/useStore";
import { connectWebSocket } from "@/lib/websocket";
import { fetchHealth, resetDemo } from "@/lib/api/systemApi";
import { fetchFleet } from "@/lib/api/machineApi";
import { fetchInventory } from "@/lib/api/inventoryApi";
import { fetchOpenIncidents } from "@/lib/api/incidentApi";
import { updateSystemHealth, setResetting, resetDashboard } from "@/store/actions/systemActions";
import { loadMachines } from "@/store/actions/machineActions";
import { loadInventory, saveReorderResult } from "@/store/actions/inventoryActions";
import { loadIncidents } from "@/store/actions/incidentActions";
import EscalationBanner from "@/components/escalation/EscalationBanner";
import AgentLogPanel from "@/components/agents/AgentLogPanel";
import InventoryTable from "@/components/inventory/InventoryTable";

// ─── Initial data fetch ───────────────────────────────────────────────────────
// Fetches all data needed on mount
// Also called after DEMO_RESET to repopulate store

const fetchAll = async () => {
  try {
    const [health, machines, inventory, incidents] = await Promise.all([
      fetchHealth(),
      fetchFleet(),
      fetchInventory(),
      fetchOpenIncidents(),
    ]);

    updateSystemHealth(health);
    loadMachines(machines);
    loadInventory(inventory);
    loadIncidents(incidents);
  } catch (err) {
    console.error("[page] Initial fetch failed:", err);
  }
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const systemStatus = useStore((s) => s.systemStatus);
  const systemHealth = useStore((s) => s.systemHealth);
  const isResetting = useStore((s) => s.isResetting);
  const lastReorder = useStore((s) => s.lastReorder);

  // ── Mount: fetch data + connect WebSocket ──────────────────────────────────
  useEffect(() => {
    fetchAll();

    const cleanup = connectWebSocket(
      process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8080/ws"
    );

    return cleanup;
  }, []);

  // ── Re-fetch after demo reset ──────────────────────────────────────────────
  // isResetting flips to false inside resetDashboard()
  // This effect fires after store clears, repopulating with fresh data
  useEffect(() => {
    if (!isResetting) return;
    fetchAll();
  }, [isResetting]);

  // ── Health poll — every 30 seconds ─────────────────────────────────────────
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const health = await fetchHealth();
        updateSystemHealth(health);
      } catch {
        // silently fail — status bar will show last known state
      }
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // ── Demo reset handler ─────────────────────────────────────────────────────
  const handleReset = async () => {
    try {
      setResetting(true);
      await resetDemo();
      resetDashboard(); // clears store — triggers re-fetch via isResetting effect
      if (lastReorder) {
        saveReorderResult(lastReorder);
      } // clear last reorder result
    } catch (err) {
      console.error("[page] Demo reset failed:", err);
      setResetting(false);
    }
  };

  // ── Status bar color ───────────────────────────────────────────────────────
  const statusColor: Record<string, string> = {
    healthy: "#0f0",
    degraded: "#f80",
    down: "#f44",
  };

  return (
    <main
      style={{
        padding: 24,
        backgroundColor: "#0d0d0d",
        minHeight: "100vh",
        color: "#eee",
      }}
    >
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
        }}
      >
        <h1 style={{ letterSpacing: 2, margin: 0 }}>
          BharatAuto — Manufacturing Command Center
        </h1>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {/* System health indicator */}
          {systemHealth && (
            <div style={{ fontSize: 12, color: "#aaa" }}>
              <span style={{ color: statusColor[systemStatus], fontWeight: "bold" }}>
                ● {systemStatus.toUpperCase()}
              </span>
              {" · "}
              Java: {systemHealth.java}
              {" · "}
              Python: {systemHealth.python}
              {" · "}
              Simulator: {systemHealth.simulator}
            </div>
          )}

          {/* Demo reset button */}
          <button
            onClick={handleReset}
            disabled={isResetting}
            style={{
              padding: "6px 14px",
              backgroundColor: isResetting ? "#333" : "#1a1a1a",
              color: isResetting ? "#666" : "#eee",
              border: "1px solid #444",
              borderRadius: 4,
              cursor: isResetting ? "not-allowed" : "pointer",
              fontSize: 13,
            }}
          >
            {isResetting ? "Resetting…" : "Reset Demo"}
          </button>
        </div>
      </div>

      {/* ── Escalation banner — always on top ───────────────────────────────── */}
      <EscalationBanner />

      {/* ── Last reorder result ─────────────────────────────────────────────── */}
      {lastReorder && (
        <div
          style={{
            border: "1px solid #333",
            borderRadius: 4,
            padding: "10px 14px",
            marginBottom: 20,
            fontSize: 13,
            color: "#aaa",
          }}
        >
          <strong style={{ color: "#8ff" }}>PO Placed: </strong>
          {lastReorder.po_number}
          {" · "}
          Delivery: {lastReorder.expected_delivery}
          {" · "}
          Cost: ₹{lastReorder.estimated_cost.toLocaleString("en-IN")}
          {" · "}
          Priority:{" "}
          <span
            style={{
              color: lastReorder.priority === "urgent" ? "#f80" : "#8f8",
            }}
          >
            {lastReorder.priority}
          </span>
          {lastReorder.requires_approval && (
            <span style={{ color: "#f44", marginLeft: 8 }}>
              ⚠ Requires approval
            </span>
          )}
        </div>
      )}

      {/* ── Main grid ───────────────────────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 32,
        }}
      >
        <AgentLogPanel />
        <InventoryTable />
      </div>
    </main>
  );
}