// TODO(ws): Replace with native WebSocket connection to ws://localhost:8000/ws/sensor-stream.
// Swap: replace `new MockWebSocketEmitter(handler)` with `new NativeWebSocketEmitter(handler)`.

import type { WsEvent, SensorUpdateEvent } from '@/types/events';
import type { Machine, SensorReadings } from '@/types/machine';
import { fetchFleet } from '@/lib/api/machineApi';

export type WsEventHandler = (event: WsEvent) => void;

interface WsEmitter {
  destroy(): void;
}

// Deterministic drift so demo replays are visually consistent.
function drift(base: number, amplitude: number, tick: number, phase: number): number {
  return +(base + amplitude * Math.sin((tick + phase) * 0.4)).toFixed(4);
}

function buildSensorUpdate(machine: Machine, tick: number): SensorUpdateEvent {
  const phase = parseInt(machine.machine_id.replace('M', ''), 10);
  const isAnomalous = machine.current_anomaly_score >= 0.65;

  const readings: SensorReadings = {
    spindle_vibration_rms: drift(machine.spindle_vibration_rms, isAnomalous ? 0.8 : 0.15, tick, phase),
    motor_torque_current: drift(machine.motor_torque_current, isAnomalous ? 4.0 : 1.2, tick, phase + 1),
    spindle_temp: drift(machine.spindle_temp, isAnomalous ? 2.5 : 0.6, tick, phase + 2),
    cutting_force_variance: drift(machine.cutting_force_variance, isAnomalous ? 0.008 : 0.003, tick, phase + 3),
    coolant_flow_rate: drift(machine.coolant_flow_rate, isAnomalous ? -0.9 : 0.2, tick, phase + 4),
    axis_position_error: drift(machine.axis_position_error, isAnomalous ? 0.002 : 0.0003, tick, phase + 5),
    spindle_speed_deviation: drift(machine.spindle_speed_deviation, isAnomalous ? 0.18 : 0.05, tick, phase + 6),
    power_consumption_delta: drift(machine.power_consumption_delta, isAnomalous ? 0.22 : 0.03, tick, phase + 7),
  };

  const anomalyDrift = drift(machine.current_anomaly_score, isAnomalous ? 0.06 : 0.02, tick, phase + 8);
  const anomaly_score = Math.min(1, Math.max(0, anomalyDrift));

  return {
    type: 'SENSOR_UPDATE',
    timestamp: new Date().toISOString(),
    machine_id: machine.machine_id,
    readings,
    ml_scores: {
      equipment_anomaly_score: anomaly_score,
      equipment_failure_predicted: anomaly_score >= 0.85,
      production_scrap_probability: Math.min(1, Math.max(0, drift(anomaly_score * 0.9, 0.04, tick, phase + 9))),
    },
    active_job_id: machine.active_job_id,
    active_job: machine.active_job,
  };
}

export class MockWebSocketEmitter implements WsEmitter {
  private handlers: Set<WsEventHandler> = new Set();
  private timers: ReturnType<typeof setInterval>[] = [];
  private fleet: Machine[] = [];
  private tick = 0;

  constructor() {
    fetchFleet().then((machines) => {
      this.fleet = machines;
      this.startEmitting();
    });
  }

  subscribe(handler: WsEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  private emit(event: WsEvent) {
    this.handlers.forEach((h) => h(event));
  }

  private startEmitting() {
    // Sensor updates every 5 s, staggered by 400 ms per machine.
    this.fleet.forEach((machine, idx) => {
      const id = setTimeout(() => {
        this.emit(buildSensorUpdate(machine, this.tick));
        const interval = setInterval(() => {
          this.tick++;
          const updated = this.fleet.find((m) => m.machine_id === machine.machine_id) ?? machine;
          this.emit(buildSensorUpdate(updated, this.tick));
        }, 5000);
        this.timers.push(interval);
      }, idx * 400) as unknown as ReturnType<typeof setInterval>;
      this.timers.push(id);
    });

    // Periodic agent action on M7 (the high-risk machine in demo data).
    const agentInterval = setInterval(() => {
      this.emit({
        type: 'AGENT_ACTION',
        timestamp: new Date().toISOString(),
        agent_type: 'maintenance',
        machine_id: 'M7',
        reasoning_trace:
          'Anomaly score crossed 0.65 threshold. Checking inventory for spindle bearing SKU-BEARING-7204. Notifying supervisor via WhatsApp.',
        actions_taken: [
          { tool: 'get_machine_status', arguments: { machine_id: 'M7' }, result: { health_score: 0.41, status: 'running' } },
          { tool: 'check_inventory', arguments: { sku_id: 'SKU-BEARING-7204' }, result: { qty_available: 3, days_of_stock: 3 } },
          { tool: 'notify_supervisor', arguments: { message: 'M7 anomaly 0.71 — bearing stock critical', severity: 'high', channel: 'whatsapp' }, result: { notified: true } },
        ],
        status: 'completed',
      });
    }, 30000);
    this.timers.push(agentInterval);

    // Periodic escalation on M12 (halted machine).
    const escalationInterval = setInterval(() => {
      this.emit({
        type: 'ESCALATION_PLACED',
        timestamp: new Date().toISOString(),
        incident_id: `INC-${1000 + this.tick}`,
        machine_id: 'M12',
        severity: 'critical',
        message: 'M12 Press Unit B halted — spindle temp 88.6°C exceeds safe limit. Safe-stop executed.',
        financial_impact_inr: 180000,
      });
    }, 60000);
    this.timers.push(escalationInterval);
  }

  destroy() {
    this.timers.forEach((t) => clearInterval(t));
    this.timers = [];
    this.handlers.clear();
  }
}

// Singleton instance shared across the app.
let _instance: MockWebSocketEmitter | null = null;

export function getWebSocketEmitter(): MockWebSocketEmitter {
  if (!_instance) _instance = new MockWebSocketEmitter();
  return _instance;
}
