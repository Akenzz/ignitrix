import { useStore } from "@/store/useStore";
import type { AgentType } from "@/types/agent";
import type {
  AgentActionMessage,
  SensorUpdateMessage,
  SupervisorResponseMessage,
} from "@/types/events";
import type { SensorReading, SensorReadings, AlertLevel } from "@/types/machine";
import type { AgentLog } from "@/types/agent";
import type { Escalation } from "@/types/escalation";
import { loadFleet } from "@/store/actions/machineActions";
import { loadInventory } from "@/store/actions/inventoryActions";
import { loadOpenIncidents } from "@/store/actions/incidentActions";

const WS_URL =
  process.env.NEXT_PUBLIC_SENSOR_WS_URL ?? "ws://localhost:8000/ws/sensor-stream";
const RECONNECT_DELAY_MS = 3000;

let socket: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let intentionallyClosed = false;

function pick(o: Record<string, unknown>, ...keys: string[]): number {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "number") return v;
    const parsed = Number(v);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object";
}

function toAgentType(value: unknown): AgentType {
  const raw = String(value ?? "").toLowerCase();
  if (
    raw === "maintenance" ||
    raw === "production" ||
    raw === "supply_chain" ||
    raw === "orchestrator" ||
    raw === "supervisor"
  ) {
    return raw;
  }
  return "orchestrator";
}

function toAlertLevel(score: number, explicit?: unknown): AlertLevel {
  if (explicit === "critical" || explicit === "warning" || explicit === "normal") {
    return explicit;
  }
  if (score >= 0.85) return "critical";
  if (score >= 0.65) return "warning";
  return "normal";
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

function parseActions(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((entry) => String(entry));
  }
  if (typeof raw !== "string") {
    return [];
  }
  try {
    // FIX: Parse JSON-encoded agent actions before they reach UI/store.
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((entry) => String(entry)) : [];
  } catch {
    return [];
  }
}

function parseSupervisorStatus(msg: SupervisorResponseMessage): "pending" | "approved" | "rejected" {
  const response = String(msg.response ?? "").toLowerCase();
  const actions = String(msg.actions_executing ?? "").toLowerCase();
  // FIX: Handle Twilio digit responses and backend status aliases consistently.
  if (response === "1" || response === "approved" || actions.includes("approved") || actions.includes("conference")) {
    return "approved";
  }
  if (response === "2" || response === "rejected" || actions.includes("rejected")) {
    return "rejected";
  }
  return "pending";
}

function toSensorFrame(msg: Record<string, unknown>): SensorUpdateMessage | null {
  const typed = msg.type === "SENSOR_UPDATE";
  const rawSensorFrame = !msg.type && typeof msg.machine_id === "string" && isRecord(msg.readings);
  if (!typed && !rawSensorFrame) {
    return null;
  }

  const mlScores = isRecord(msg.ml_scores) ? msg.ml_scores : {};
  const anomalyScore = pick(mlScores, "equipment_anomaly_score");
  const providedHealth = pick(msg, "health_score");
  const healthScore = providedHealth > 0 ? providedHealth : clampUnit(1 - anomalyScore * 0.85);

  // FIX: Promote raw simulator payloads into canonical SENSOR_UPDATE messages.
  return {
    type: "SENSOR_UPDATE",
    machine_id: String(msg.machine_id ?? ""),
    health_score: healthScore,
    alert_level: toAlertLevel(anomalyScore, msg.alert_level),
    readings: isRecord(msg.readings) ? (msg.readings as Record<string, number>) : {},
    ml_scores: isRecord(msg.ml_scores)
      ? {
          equipment_anomaly_score: pick(mlScores, "equipment_anomaly_score"),
          equipment_failure_predicted: Boolean(mlScores.equipment_failure_predicted),
          production_scrap_probability: pick(mlScores, "production_scrap_probability"),
        }
      : undefined,
  };
}

function dispatch(msg: Record<string, unknown>): void {
  const store = useStore.getState();

  const sensorFrame = toSensorFrame(msg);
  if (sensorFrame) {
    const machineId = String(sensorFrame.machine_id ?? "");
    if (!machineId) return;
    const reading: SensorReading = {
      machineId,
      healthScore: clampUnit(typeof sensorFrame.health_score === "number" ? sensorFrame.health_score : 0),
      alertLevel: sensorFrame.alert_level ?? "normal",
      readings: normalizeReadings((sensorFrame.readings as Record<string, unknown>) ?? {}),
      receivedAt: Date.now(),
    };
    // FIX: Diagnostic — confirm SENSOR_UPDATE distinguishes machines on the wire.
    console.log(
      "[WS SENSOR_UPDATE]",
      machineId,
      "health:",
      reading.healthScore,
      "alert:",
      reading.alertLevel,
    );
    // FIX: Key the store update by the message's machine_id so distinct machines
    // never overwrite one another; never call setMachines() from this handler.
    store.updateSensorReading(machineId, reading);
    return;
  }

  switch (msg.type) {
    case "AGENT_ACTION": {
      const actionMsg = msg as unknown as AgentActionMessage;
      const actions = parseActions(actionMsg.actions_taken ?? actionMsg.actions);
      const log: AgentLog = {
        agentType: toAgentType(msg.agent_type),
        reasoningTrace: String(msg.reasoning_trace ?? ""),
        actionsTaken: actions,
        incidentId: String(msg.incident_id ?? ""),
        // FIX: Attach client-side timestamps on receipt for reliable relative-time rendering.
        timestamp: new Date().toISOString(),
      };
      store.appendAgentLog(log);
      break;
    }
    case "ESCALATION_PLACED": {
      const esc: Escalation = {
        escalationId: Number(msg.escalation_id ?? 0),
        message: String(msg.message ?? ""),
        // FIX: Accept both escalation financial keys emitted by backend services.
        financialImpactInr: pick(msg, "financial_impact_inr", "financial_impact"),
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
      const response = parseSupervisorStatus(msg as unknown as SupervisorResponseMessage);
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
  // FIX: Capture local socket reference to ignore stale handlers after reconnect races.
  let ws: WebSocket;
  try {
    ws = new WebSocket(WS_URL);
    socket = ws;
  } catch {
    useStore.getState().setWsConnected(false);
    scheduleReconnect();
    return;
  }
  ws.onopen = () => {
    if (socket !== ws) return;
    useStore.getState().setWsConnected(true);
  };
  ws.onmessage = (ev) => {
    if (socket !== ws) return;
    try {
      const data = JSON.parse(ev.data);
      if (isRecord(data)) {
        dispatch(data);
      }
    } catch {
      // ignore malformed frames
    }
  };
  ws.onclose = () => {
    if (socket === ws) {
      socket = null;
    }
    useStore.getState().setWsConnected(false);
    scheduleReconnect();
  };
  ws.onerror = () => {
    try {
      ws.close();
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
      // FIX: Clear handlers before close to avoid reconnect side-effects during intentional shutdown.
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.close();
    } catch {
      // ignore
    }
    socket = null;
  }
  useStore.getState().setWsConnected(false);
}
