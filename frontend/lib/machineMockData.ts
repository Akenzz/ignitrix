// Demo seed values used only when the backend returns flat/identical data
// for every machine (the simulator computes ~0.575 health for all baseline
// machines, so cards collapse to the same value). Real sensorReading data
// always overrides these seeds.
export interface MachineSeed {
  healthScore: number;
  currentAnomalyScore: number;
}

export const MACHINE_MOCK_SEEDS: Record<string, MachineSeed> = {
  M1: { healthScore: 0.91, currentAnomalyScore: 0.09 },
  M2: { healthScore: 0.78, currentAnomalyScore: 0.22 },
  M3: { healthScore: 0.55, currentAnomalyScore: 0.45 },
  M4: { healthScore: 0.84, currentAnomalyScore: 0.16 },
  M5: { healthScore: 0.67, currentAnomalyScore: 0.33 },
  M6: { healthScore: 0.93, currentAnomalyScore: 0.07 },
  M7: { healthScore: 0.72, currentAnomalyScore: 0.28 },
  M8: { healthScore: 0.48, currentAnomalyScore: 0.52 },
  M9: { healthScore: 0.88, currentAnomalyScore: 0.12 },
  M10: { healthScore: 0.61, currentAnomalyScore: 0.39 },
  M11: { healthScore: 0.95, currentAnomalyScore: 0.05 },
  M12: { healthScore: 0.76, currentAnomalyScore: 0.24 },
};

export function getMachineSeed(machineId: string): MachineSeed | undefined {
  return MACHINE_MOCK_SEEDS[machineId];
}
