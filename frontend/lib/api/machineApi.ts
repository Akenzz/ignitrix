import type { Machine } from '@/types/machine';

const MOCK_FLEET: Machine[] = [
  {
    machine_id: 'M1', name: 'CNC Mill A', type: 'milling', status: 'running',
    health_score: 0.91, tooling_type: 'milling', location: 'Bay 1',
    last_maintenance: '2026-03-15T08:00:00Z', active_job_id: 'JOB-101', active_job: 'JOB-101',
    current_anomaly_score: 0.11, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 2.81, motor_torque_current: 104.2, spindle_temp: 54.8,
    cutting_force_variance: 0.048, coolant_flow_rate: 20.4, axis_position_error: 0.0028,
    spindle_speed_deviation: 0.98, power_consumption_delta: 0.07,
  },
  {
    machine_id: 'M2', name: 'CNC Mill B', type: 'milling', status: 'running',
    health_score: 0.88, tooling_type: 'milling', location: 'Bay 1',
    last_maintenance: '2026-03-20T08:00:00Z', active_job_id: 'JOB-102', active_job: 'JOB-102',
    current_anomaly_score: 0.14, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 2.95, motor_torque_current: 106.1, spindle_temp: 56.2,
    cutting_force_variance: 0.051, coolant_flow_rate: 20.1, axis_position_error: 0.0031,
    spindle_speed_deviation: 1.02, power_consumption_delta: 0.09,
  },
  {
    machine_id: 'M3', name: 'CNC Mill C', type: 'milling', status: 'running',
    health_score: 0.79, tooling_type: 'milling', location: 'Bay 2',
    last_maintenance: '2026-02-28T08:00:00Z', active_job_id: 'JOB-103', active_job: 'JOB-103',
    current_anomaly_score: 0.22, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 3.14, motor_torque_current: 108.5, spindle_temp: 57.9,
    cutting_force_variance: 0.057, coolant_flow_rate: 19.7, axis_position_error: 0.0035,
    spindle_speed_deviation: 1.08, power_consumption_delta: 0.12,
  },
  {
    machine_id: 'M4', name: 'CNC Mill D', type: 'milling', status: 'idle',
    health_score: 0.85, tooling_type: 'milling', location: 'Bay 2',
    last_maintenance: '2026-04-01T08:00:00Z', active_job_id: null, active_job: null,
    current_anomaly_score: 0.09, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 0.42, motor_torque_current: 12.1, spindle_temp: 32.5,
    cutting_force_variance: 0.003, coolant_flow_rate: 5.2, axis_position_error: 0.0008,
    spindle_speed_deviation: 0.12, power_consumption_delta: 0.02,
  },
  {
    machine_id: 'M5', name: 'Lathe Alpha', type: 'turning', status: 'running',
    health_score: 0.72, tooling_type: 'turning', location: 'Bay 3',
    last_maintenance: '2026-02-10T08:00:00Z', active_job_id: 'JOB-201', active_job: 'JOB-201',
    current_anomaly_score: 0.38, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 3.68, motor_torque_current: 112.3, spindle_temp: 61.4,
    cutting_force_variance: 0.068, coolant_flow_rate: 19.1, axis_position_error: 0.0042,
    spindle_speed_deviation: 1.19, power_consumption_delta: 0.18,
  },
  {
    machine_id: 'M6', name: 'Lathe Beta', type: 'turning', status: 'running',
    health_score: 0.67, tooling_type: 'turning', location: 'Bay 3',
    last_maintenance: '2026-01-25T08:00:00Z', active_job_id: 'JOB-202', active_job: 'JOB-202',
    current_anomaly_score: 0.44, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 4.11, motor_torque_current: 115.8, spindle_temp: 63.7,
    cutting_force_variance: 0.074, coolant_flow_rate: 18.6, axis_position_error: 0.0051,
    spindle_speed_deviation: 1.31, power_consumption_delta: 0.24,
  },
  {
    machine_id: 'M7', name: 'Lathe Gamma', type: 'turning', status: 'running',
    health_score: 0.41, tooling_type: 'turning', location: 'Bay 4',
    last_maintenance: '2025-12-15T08:00:00Z', active_job_id: 'JOB-441', active_job: 'JOB-441',
    current_anomaly_score: 0.71, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 5.88, motor_torque_current: 134.2, spindle_temp: 74.3,
    cutting_force_variance: 0.089, coolant_flow_rate: 15.3, axis_position_error: 0.0118,
    spindle_speed_deviation: 1.84, power_consumption_delta: 1.47,
  },
  {
    machine_id: 'M8', name: 'Lathe Delta', type: 'turning', status: 'maintenance',
    health_score: 0.55, tooling_type: 'turning', location: 'Bay 4',
    last_maintenance: '2026-04-25T06:00:00Z', active_job_id: null, active_job: null,
    current_anomaly_score: 0.52, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 4.42, motor_torque_current: 118.6, spindle_temp: 65.1,
    cutting_force_variance: 0.077, coolant_flow_rate: 17.9, axis_position_error: 0.0067,
    spindle_speed_deviation: 1.44, power_consumption_delta: 0.31,
  },
  {
    machine_id: 'M9', name: 'Grinder X1', type: 'grinding', status: 'running',
    health_score: 0.82, tooling_type: 'grinding', location: 'Bay 5',
    last_maintenance: '2026-03-30T08:00:00Z', active_job_id: 'JOB-301', active_job: 'JOB-301',
    current_anomaly_score: 0.19, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 3.02, motor_torque_current: 107.4, spindle_temp: 56.9,
    cutting_force_variance: 0.053, coolant_flow_rate: 19.9, axis_position_error: 0.0033,
    spindle_speed_deviation: 1.06, power_consumption_delta: 0.11,
  },
  {
    machine_id: 'M10', name: 'Grinder X2', type: 'grinding', status: 'idle',
    health_score: 0.93, tooling_type: 'grinding', location: 'Bay 5',
    last_maintenance: '2026-04-10T08:00:00Z', active_job_id: null, active_job: null,
    current_anomaly_score: 0.07, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 0.38, motor_torque_current: 11.4, spindle_temp: 31.2,
    cutting_force_variance: 0.002, coolant_flow_rate: 4.8, axis_position_error: 0.0006,
    spindle_speed_deviation: 0.09, power_consumption_delta: 0.01,
  },
  {
    machine_id: 'M11', name: 'Press Unit A', type: 'general', status: 'running',
    health_score: 0.76, tooling_type: 'general', location: 'Bay 6',
    last_maintenance: '2026-03-05T08:00:00Z', active_job_id: 'JOB-401', active_job: 'JOB-401',
    current_anomaly_score: 0.27, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 3.31, motor_torque_current: 109.7, spindle_temp: 58.4,
    cutting_force_variance: 0.061, coolant_flow_rate: 19.5, axis_position_error: 0.0038,
    spindle_speed_deviation: 1.14, power_consumption_delta: 0.15,
  },
  {
    machine_id: 'M12', name: 'Press Unit B', type: 'general', status: 'halted',
    health_score: 0.28, tooling_type: 'general', location: 'Bay 6',
    last_maintenance: '2025-11-20T08:00:00Z', active_job_id: 'JOB-402', active_job: 'JOB-402',
    current_anomaly_score: 0.89, last_sensor_timestamp: new Date().toISOString(),
    spindle_vibration_rms: 7.14, motor_torque_current: 148.9, spindle_temp: 88.6,
    cutting_force_variance: 0.098, coolant_flow_rate: 10.2, axis_position_error: 0.0291,
    spindle_speed_deviation: 2.61, power_consumption_delta: 2.18,
  },
];

// TODO(api): Replace with real fetch when backend is live.
// Endpoint: GET /api/machines/fleet
export async function fetchFleet(): Promise<Machine[]> {
  return structuredClone(MOCK_FLEET);
}

// TODO(api): Replace with real fetch when backend is live.
// Endpoint: GET /api/machines/:id
export async function fetchMachine(id: string): Promise<Machine | null> {
  return structuredClone(MOCK_FLEET.find((m) => m.machine_id === id) ?? null);
}
