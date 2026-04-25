import { create } from "zustand";
import type { AgentLog } from "@/types/agent";
import type { Escalation } from "@/types/escalation";
import type { InventoryItem, ReorderResult } from "@/types/inventory";
import type { Machine } from "@/types/machine";
import type { Incident } from "@/types/incident";
import type { SystemHealth, SystemStatus } from "@/types/system";

// ─── Derive overall system status from health check ───────────────────────────
const deriveSystemStatus = (health: SystemHealth): SystemStatus => {
  if (Object.values(health).every((v) => v === "ok")) return "healthy";
  if (Object.values(health).every((v) => v === "error")) return "down";
  return "degraded";
};

// ─── State ────────────────────────────────────────────────────────────────────

type AppState = {
  // Agent
  logs: AgentLog[];

  // Escalation
  escalation: Escalation | null;

  // Inventory
  inventory: InventoryItem[];
  lastReorder: ReorderResult | null;  // result of last POST /api/inventory/reorder

  // Fleet
  machines: Machine[];
  selectedMachineId: string | null;   // drives detail panel

  // Incidents
  incidents: Incident[];

  // System
  systemHealth: SystemHealth | null;
  systemStatus: SystemStatus;         // derived from systemHealth
  isResetting: boolean;               // true while POST /api/demo/reset is in flight
};

// ─── Actions ──────────────────────────────────────────────────────────────────

type AppActions = {
  // Agent
  prependLog: (log: AgentLog) => void;
  setLogs: (logs: AgentLog[]) => void;

  // Escalation
  setEscalation: (escalation: Escalation | null) => void;
  updateEscalationResponse: (
    response: Escalation["response"],
    responseAt: string | null
  ) => void;
  clearEscalation: () => void;

  // Inventory
  setInventory: (items: InventoryItem[]) => void;
  updateInventoryItem: (updated: InventoryItem) => void;
  setLastReorder: (result: ReorderResult | null) => void;

  // Fleet
  setMachines: (machines: Machine[]) => void;
  updateMachine: (partial: Partial<Machine> & { machine_id: string }) => void;
  selectMachine: (machineId: string | null) => void;

  // Incidents
  setIncidents: (incidents: Incident[]) => void;
  resolveIncident: (incidentId: string) => void;

  // System
  setSystemHealth: (health: SystemHealth) => void;
  setIsResetting: (value: boolean) => void;
  resetDashboard: () => void;         // clears all state after POST /api/demo/reset
};

// ─── Store ────────────────────────────────────────────────────────────────────

export const useStore = create<AppState & AppActions>((set) => ({
  // ── Initial state — all empty, components show loading/empty states ──────────
  // Mock data has been removed — real data comes from API calls on mount
  // and WebSocket events from ws://localhost:8080/ws

  logs: [],
  escalation: null,
  inventory: [],
  lastReorder: null,
  machines: [],
  selectedMachineId: null,
  incidents: [],
  systemHealth: null,
  systemStatus: "healthy",
  isResetting: false,

  // ── Agent ──────────────────────────────────────────────────────────────────

  prependLog: (log) =>
    set((state) => ({ logs: [log, ...state.logs] })),

  setLogs: (logs) => set({ logs }),

  // ── Escalation ─────────────────────────────────────────────────────────────

  setEscalation: (escalation) => set({ escalation }),

  updateEscalationResponse: (response, responseAt) =>
    set((state) => {
      if (!state.escalation) return state;
      return {
        escalation: { ...state.escalation, response, responseAt },
      };
    }),

  clearEscalation: () => set({ escalation: null }),

  // ── Inventory ──────────────────────────────────────────────────────────────

  setInventory: (items) => set({ inventory: items }),

  updateInventoryItem: (updated) =>
    set((state) => ({
      inventory: state.inventory.map((item) =>
        item.sku_id === updated.sku_id ? updated : item
      ),
    })),

  setLastReorder: (result) => set({ lastReorder: result }),

  // ── Fleet ──────────────────────────────────────────────────────────────────

  setMachines: (machines) => set({ machines }),

  // Partial patch by machine_id — used by SENSOR_UPDATE WebSocket event
  updateMachine: (partial) =>
    set((state) => ({
      machines: state.machines.map((m) =>
        m.machine_id === partial.machine_id ? { ...m, ...partial } : m
      ),
    })),

  selectMachine: (machineId) => set({ selectedMachineId: machineId }),

  // ── Incidents ──────────────────────────────────────────────────────────────

  setIncidents: (incidents) => set({ incidents }),

  // Patch status to resolved without re-fetching full list
  resolveIncident: (incidentId) =>
    set((state) => ({
      incidents: state.incidents.map((inc) =>
        inc.incident_id === incidentId
          ? { ...inc, status: "resolved" as const }
          : inc
      ),
    })),

  // ── System ─────────────────────────────────────────────────────────────────

  setSystemHealth: (health) =>
    set({
      systemHealth: health,
      systemStatus: deriveSystemStatus(health),
    }),

  setIsResetting: (value) => set({ isResetting: value }),

  // Called after POST /api/demo/reset succeeds
  // Clears all runtime state — API calls in page.tsx will repopulate
  resetDashboard: () =>
    set({
      logs: [],
      escalation: null,
      inventory: [],
      lastReorder: null,
      machines: [],
      selectedMachineId: null,
      incidents: [],
      isResetting: false,
    }),
}));