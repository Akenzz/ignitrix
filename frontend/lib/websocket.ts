import { useStore } from "@/store/useStore";
import type { SensorReading, SensorReadings, AlertLevel } from "@/types/machine";
import type { AgentLog } from "@/types/agent";
import type { Escalation } from "@/types/escalation";
import { loadFleet } from "@/store/actions/machineActions";
import { loadInventory } from "@/store/actions/inventoryActions";
import { loadOpenIncidents } from "@/store/actions/incidentActions";

const WS_URL = "ws://localhost:8080/ws";
const RECONNECT_DELAY_MS = 3000;

let socket: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let intentionallyClosed = false;

function pick(o: Record<string, unknown>, ...keys: string[]): number {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "number") return v;
  }
  return 0;
}

function normalizeReadings(r: Record<string, unknown>): SensorReadings {
  return {
    spindleVibrationRms: pick(r, "spindleVibrationRms", "spindle_vibration_rms"),
    motorTorqueCurrent: pick(r, "motorTorqueCurrent", "motor_torque_current"),
    spindleTemp: pick(r, "spindleTemp", "spindle_temp"),
    cuttingForceVariance: pick(r, "cuttingForceVariance", "cutting_force_variance"),
    coolantFlowRate: pick(r, "coolantFlowRate", "coolant_flow_rate"),
    axisPositionError: pick(r, "axisPositionError", "axis_position_error"),
    spindleSpeedDeviation: pick(r, "spindleSpeedDeviation", "spindle_speed_deviation"),
    powerConsumptionDelta: pick(r, "powerConsumptionDelta", "power_consumption_delta"),
  };
}

function dispatch(msg: { type: string; [k: string]: unknown }): void {
  const store = useStore.getState();
  switch (msg.type) {
    case "SENSOR_UPDATE": {
      const machineId = String(msg.machine_id ?? "");
      if (!machineId) return;
      const reading: SensorReading = {
        machineId,
        healthScore: typeof msg.health_score === "number" ? msg.health_score : 0,
        alertLevel: (msg.alert_level as AlertLevel) ?? "normal",
        readings: normalizeReadings((msg.readings as Record<string, unknown>) ?? {}),
        receivedAt: Date.now(),
      };
      store.updateSensorReading(machineId, reading);
      break;
    }
    case "AGENT_ACTION": {
      let actions: string[] = [];
      const raw = msg.actions_taken;
      try {
        if (typeof raw === "string") {
          const parsed = JSON.parse(raw);
          actions = Array.isArray(parsed) ? parsed.map(String) : [];
        } else if (Array.isArray(raw)) {
          actions = raw.map((a) => (typeof a === "string" ? a : JSON.stringify(a)));
        }
      } catch {
        actions = [];
      }
      const log: AgentLog = {
        agentType: String(msg.agent_type ?? "unknown"),
        reasoningTrace: String(msg.reasoning_trace ?? ""),
        actionsTaken: actions,
        incidentId: String(msg.incident_id ?? ""),
        timestamp: new Date().toISOString(),
      };
      store.appendAgentLog(log);
      break;
    }
    case "ESCALATION_PLACED": {
      const esc: Escalation = {
        escalationId: Number(msg.escalation_id ?? 0),
        message: String(msg.message ?? ""),
        financialImpactInr:
          typeof msg.financial_impact_inr === "number" ? msg.financial_impact_inr : 0,
        timestamp: String(msg.timestamp ?? new Date().toISOString()),
        status: "pending",
        callPlaced: true,
        machineId: msg.machine_id ? String(msg.machine_id) : undefined,
      };
      store.setEscalation(esc);
      break;
    }
    case "SUPERVISOR_RESPONSE": {
      const id = Number(msg.escalation_id ?? 0);
      const response = msg.response === "approved" || msg.response === "rejected"
        ? msg.response
        : "pending";
      if (response !== "pending") {
        store.updateEscalationStatus(id, response);
      }
      break;
    }
    case "INCIDENT_RESOLVED": {
      const incidentId = String(msg.incident_id ?? "");
      if (incidentId) store.resolveIncident(incidentId);
      break;
    }
    case "DEMO_RESET": {
      store.clearEscalation();
      store.setAgentLogs([]);
      Promise.allSettled([loadFleet(), loadInventory(), loadOpenIncidents()]);
      break;
    }
  }
}

function scheduleReconnect(): void {
  if (intentionallyClosed) return;
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, RECONNECT_DELAY_MS);
}

export function connect(): void {
  if (typeof window === "undefined") return;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }
  intentionallyClosed = false;
  try {
    socket = new WebSocket(WS_URL);
  } catch {
    useStore.getState().setWsConnected(false);
    scheduleReconnect();
    return;
  }
  socket.onopen = () => {
    useStore.getState().setWsConnected(true);
  };
  socket.onmessage = (ev) => {
    try {
      const data = JSON.parse(ev.data);
      if (data && typeof data.type === "string") dispatch(data);
    } catch {
      // ignore malformed frames
    }
  };
  socket.onclose = () => {
    useStore.getState().setWsConnected(false);
    scheduleReconnect();
  };
  socket.onerror = () => {
    try {
      socket?.close();
    } catch {
      // close errors are non-fatal
    }
  };
}

export function disconnect(): void {
  intentionallyClosed = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (socket) {
    try {
      socket.close();
    } catch {
      // ignore
    }
    socket = null;
  }
  useStore.getState().setWsConnected(false);
}
