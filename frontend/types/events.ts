import type { AlertLevel } from "./machine";

export interface SensorUpdateMessage {
  type: "SENSOR_UPDATE";
  machine_id: string;
  health_score: number;
  readings: Record<string, number>;
  alert_level: AlertLevel;
}

export interface AgentActionMessage {
  type: "AGENT_ACTION";
  agent_type: string;
  reasoning_trace: string;
  actions_taken: string;
  incident_id: string;
}

export interface EscalationPlacedMessage {
  type: "ESCALATION_PLACED";
  escalation_id: number;
  message: string;
  financial_impact_inr: number;
  timestamp: string;
  machine_id?: string;
}

export interface SupervisorResponseMessage {
  type: "SUPERVISOR_RESPONSE";
  escalation_id: number;
  response: "approved" | "rejected";
  actions_executing?: string[];
}

export interface IncidentResolvedMessage {
  type: "INCIDENT_RESOLVED";
  incident_id: string;
  summary: string;
  total_time_minutes: number;
  loss_prevented_inr: number;
}

export interface DemoResetMessage {
  type: "DEMO_RESET";
}

export type WsMessage =
  | SensorUpdateMessage
  | AgentActionMessage
  | EscalationPlacedMessage
  | SupervisorResponseMessage
  | IncidentResolvedMessage
  | DemoResetMessage;
