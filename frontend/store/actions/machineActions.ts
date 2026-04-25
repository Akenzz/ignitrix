import type { Machine } from "@/types/machine";
import type { RawSensorUpdate } from "@/types/machine";
import { useStore } from "@/store/useStore";

// Called by fleetApi on initial load
export const loadMachines = (machines: Machine[]): void => {
  useStore.getState().setMachines(machines);
};

// Called by wsHandler on SENSOR_UPDATE event
// Only patches changed fields — does not replace full machine object
export const applySensorUpdate = (raw: RawSensorUpdate): void => {
  useStore.getState().updateMachine({
    machine_id: raw.machineId,
    ...(raw.healthScore !== undefined && { health_score: raw.healthScore }),
    ...(raw.currentAnomalyScore !== undefined && { anomaly_score: raw.currentAnomalyScore }),
    ...(raw.status !== undefined && { status: raw.status }),
    last_updated: raw.timestamp,
  });
};

// Called when user clicks a machine in the fleet panel
export const selectMachine = (machineId: string | null): void => {
  useStore.getState().selectMachine(machineId);
};