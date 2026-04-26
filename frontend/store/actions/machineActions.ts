import { fetchFleet } from "@/lib/api/machineApi";
import { useStore } from "@/store/useStore";
import type { Machine, SensorReading } from "@/types/machine";

export async function loadFleet(): Promise<void> {
  const machines = await fetchFleet();
  useStore.getState().setMachines(machines);
}

export function setMachines(machines: Machine[]): void {
  useStore.getState().setMachines(machines);
}

export function updateSensorReading(machineId: string, reading: SensorReading): void {
  useStore.getState().updateSensorReading(machineId, reading);
}
