export type MachineStatus = 'running' | 'idle' | 'maintenance' | 'halted';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type MachineType = 'milling' | 'turning' | 'grinding' | 'general';
export type MachineState = 'GREEN' | 'YELLOW' | 'RED';

export interface SensorReadings {
  spindle_vibration_rms: number;
  motor_torque_current: number;
  spindle_temp: number;
  cutting_force_variance: number;
  coolant_flow_rate: number;
  axis_position_error: number;
  spindle_speed_deviation: number;
  power_consumption_delta: number;
}

export interface MLScores {
  equipment_anomaly_score: number;
  equipment_failure_predicted: boolean;
  production_scrap_probability: number;
}

export interface Machine {
  machine_id: string;
  name: string;
  type: MachineType;
  status: MachineStatus;
  health_score: number;
  tooling_type: string;
  location: string;
  last_maintenance: string;
  active_job_id: string | null;
  active_job: string | null;
  current_anomaly_score: number;
  last_sensor_timestamp: string;
  spindle_vibration_rms: number;
  motor_torque_current: number;
  spindle_temp: number;
  cutting_force_variance: number;
  coolant_flow_rate: number;
  axis_position_error: number;
  spindle_speed_deviation: number;
  power_consumption_delta: number;
}

export function machineState(m: Machine): MachineState {
  if (m.status === 'halted' || m.current_anomaly_score >= 0.65 || m.health_score < 0.5) return 'RED';
  if (m.current_anomaly_score >= 0.35 || m.health_score < 0.75) return 'YELLOW';
  return 'GREEN';
}
