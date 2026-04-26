import type { SensorReading, AlertLevel } from "@/types/machine";

// Demo seed values used as fallback when the backend returns flat/identical
// data for every machine (the simulator computes ~0.575 health for all
// baseline machines, so cards collapse to the same value). Real WebSocket
// data — when distinct — overrides these seeds.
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

function clamp01(v: number): number {
  return Math.max(0.05, Math.min(0.99, v));
}

// Random offset in [-mag, +mag).
export function jitter(mag: number): number {
  return (Math.random() * 2 - 1) * mag;
}

export function alertFromHealth(health: number): AlertLevel {
  if (health < 0.55) return "critical";
  if (health < 0.75) return "warning";
  return "normal";
}

// Build a synthetic SensorReading that drifts around the given health value.
// Used by the live-drift hook so the dashboard always animates, even when
// the backend simulator is silent or producing flat values.
export function synthesizeReading(
  machineId: string,
  baseHealth: number,
): SensorReading {
  const health = clamp01(baseHealth + jitter(0.025));
  const anomaly = clamp01(1 - health);
  return {
    machineId,
    healthScore: health,
    alertLevel: alertFromHealth(health),
    readings: {
      spindleVibrationRms: 2.85 + (1 - health) * 4 + jitter(0.15),
      motorTorqueCurrent: 105 + (1 - health) * 50 + jitter(2.5),
      spindleTemp: 55 + (1 - health) * 35 + jitter(1.2),
      cuttingForceVariance: 0.05 + (1 - health) * 0.18 + jitter(0.01),
      coolantFlowRate: 20 - (1 - health) * 11 + jitter(0.4),
      axisPositionError: 0.003 + (1 - health) * 0.035 + jitter(0.0005),
      spindleSpeedDeviation: 1 + (1 - health) * 13 + jitter(0.2),
      powerConsumptionDelta: (1 - health) * 38 + jitter(1.5),
    },
    receivedAt: Date.now(),
  };
}

// Per-session randomized starting health for each machine — varies on every
// page refresh so the dashboard never looks frozen between reloads.
export function initialDriftHealth(machineId: string): number {
  const seed = MACHINE_MOCK_SEEDS[machineId]?.healthScore ?? 0.75;
  return clamp01(seed + jitter(0.06));
}
