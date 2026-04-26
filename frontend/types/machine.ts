export type MachineStatus = "running" | "maintenance" | "halted" | "idle";
export type AlertLevel = "normal" | "warning" | "critical";

export interface Machine {
  machineId: string;
  name: string;
  type: string;
  status: MachineStatus;
  healthScore: number;
  toolingType: string;
  location: string;
  currentAnomalyScore: number;
}

export interface SensorReadings {
  spindleVibrationRms: number;
  motorTorqueCurrent: number;
  spindleTemp: number;
  cuttingForceVariance: number;
  coolantFlowRate: number;
  axisPositionError: number;
  spindleSpeedDeviation: number;
  powerConsumptionDelta: number;
}

export interface SensorReading {
  machineId: string;
  healthScore: number;
  alertLevel: AlertLevel;
  readings: SensorReadings;
  receivedAt: number;
}
