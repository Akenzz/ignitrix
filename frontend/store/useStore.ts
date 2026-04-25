import { create } from 'zustand';
import type { Machine } from '@/types/machine';

// --- Machines slice (Person 1) ---

interface MachinesSlice {
  machines: Machine[];
  wsConnected: boolean;
  setMachines: (machines: Machine[]) => void;
  setWsConnected: (connected: boolean) => void;
  updateMachineSensors: (machineId: string, patch: Partial<Machine>) => void;
  updateMachineField: <K extends keyof Machine>(machineId: string, field: K, value: Machine[K]) => void;
}

// --- Stub slices for Person 2 — do not implement these ---

interface AgentLogsSlice {
  // Implemented by Person 2 in store/actions/agentActions.ts
}

interface EscalationSlice {
  // Implemented by Person 2 in store/actions/escalationActions.ts
}

interface InventorySlice {
  // Implemented by Person 2 in store/actions/inventoryActions.ts
}

type StoreState = MachinesSlice & AgentLogsSlice & EscalationSlice & InventorySlice;

export const useStore = create<StoreState>()((set) => ({
  // machines slice
  machines: [],
  wsConnected: false,

  setMachines: (machines) => set({ machines }),

  setWsConnected: (connected) => set({ wsConnected: connected }),

  updateMachineSensors: (machineId, patch) =>
    set((state) => ({
      machines: state.machines.map((m) =>
        m.machine_id === machineId ? { ...m, ...patch } : m,
      ),
    })),

  updateMachineField: (machineId, field, value) =>
    set((state) => ({
      machines: state.machines.map((m) =>
        m.machine_id === machineId ? { ...m, [field]: value } : m,
      ),
    })),
}));
