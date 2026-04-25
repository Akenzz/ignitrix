import type { Machine } from '@/types/machine';
import type { SensorUpdateEvent } from '@/types/events';
import { fetchFleet } from '@/lib/api/machineApi';
import { useStore } from '@/store/useStore';

export async function loadFleet() {
  // TODO(api): GET /api/machines/fleet — replace with real fetch when backend is live.
  const machines = await fetchFleet();
  useStore.getState().setMachines(machines);
}

export function applyMachineSensorUpdate(event: SensorUpdateEvent) {
  const state = useStore.getState();
  // Mark WebSocket as live on first received event.
  if (!state.wsConnected) state.setWsConnected(true);
  state.updateMachineSensors(event.machine_id, {
    current_anomaly_score: event.ml_scores.equipment_anomaly_score,
    last_sensor_timestamp: event.timestamp,
    active_job_id: event.active_job_id,
    active_job: event.active_job,
    ...event.readings,
  });
}

export function setMachineStatus(machineId: string, status: Machine['status']) {
  useStore.getState().updateMachineField(machineId, 'status', status);
}
