import { create } from "zustand";
import type { Machine, SensorReading } from "@/types/machine";
import type { AgentLog } from "@/types/agent";
import type { Incident } from "@/types/incident";
import type { InventoryItem } from "@/types/inventory";
import type { Escalation, EscalationStatus } from "@/types/escalation";
import type { SystemHealth } from "@/types/system";

interface StoreState {
  machines: Machine[];
  sensorReadings: Record<string, SensorReading>;
  agentLogs: AgentLog[];
  incidents: Incident[];
  inventory: InventoryItem[];
  activeEscalation: Escalation | null;
  systemHealth: SystemHealth | null;
  wsConnected: boolean;

  setMachines: (machines: Machine[]) => void;
  updateSensorReading: (machineId: string, reading: SensorReading) => void;

  appendAgentLog: (log: AgentLog) => void;
  setAgentLogs: (logs: AgentLog[]) => void;

  setIncidents: (incidents: Incident[]) => void;
  resolveIncident: (incidentId: string) => void;

  setInventory: (items: InventoryItem[]) => void;

  setEscalation: (esc: Escalation) => void;
  updateEscalationStatus: (id: number, status: EscalationStatus) => void;
  clearEscalation: () => void;

  setSystemHealth: (health: SystemHealth) => void;
  setWsConnected: (connected: boolean) => void;
}

export const useStore = create<StoreState>((set) => ({
  machines: [],
  sensorReadings: {},
  agentLogs: [],
  incidents: [],
  inventory: [],
  activeEscalation: null,
  systemHealth: null,
  wsConnected: false,

  setMachines: (machines) => set({ machines }),
  updateSensorReading: (machineId, reading) =>
    set((s) => ({
      sensorReadings: { ...s.sensorReadings, [machineId]: reading },
    })),

  // FIX: Append logs chronologically and keep the latest 200 entries for stable bottom auto-scroll.
  appendAgentLog: (log) =>
    set((s) => ({ agentLogs: [...s.agentLogs, log].slice(-200) })),
  setAgentLogs: (agentLogs) => set({ agentLogs }),

  setIncidents: (incidents) => set({ incidents }),
  resolveIncident: (incidentId) =>
    set((s) => ({
      incidents: s.incidents.map((i) =>
        i.incidentId === incidentId ? { ...i, status: "resolved" as const } : i,
      ),
    })),

  setInventory: (inventory) => set({ inventory }),

  setEscalation: (activeEscalation) => set({ activeEscalation }),
  updateEscalationStatus: (id, status) =>
    set((s) => ({
      activeEscalation:
        s.activeEscalation && s.activeEscalation.escalationId === id
          ? { ...s.activeEscalation, status }
          : s.activeEscalation,
    })),
  clearEscalation: () => set({ activeEscalation: null }),

  setSystemHealth: (systemHealth) => set({ systemHealth }),
  setWsConnected: (wsConnected) => set({ wsConnected }),
}));
