import type { AlertLevel } from "./machine";

export interface SensorUpdateMessage {
  // FIX: Support both typed SENSOR_UPDATE events and raw simulator frames without a type field.
  type?: "SENSOR_UPDATE";
  machine_id: string;
  health_score?: number;
  readings: Record<string, number>;
  alert_level?: AlertLevel;
  ml_scores?: {
    equipment_anomaly_score?: number;
    equipment_failure_predicted?: boolean;
    production_scrap_probability?: number;
  };
}

export interface AgentActionMessage {
  type: "AGENT_ACTION";
  agent_type: string;
  reasoning_trace: string;
  // FIX: Accept both actions_taken and actions keys emitted by different backend publishers.
  actions_taken?: string;
  actions?: string;
  incident_id: string;
}

export interface EscalationPlacedMessage {
  type: "ESCALATION_PLACED";
  escalation_id: number;
  message: string;
  // FIX: Accept both inr and non-inr key variants from escalation broadcasters.
  financial_impact_inr?: number;
  financial_impact?: number;
  timestamp: string;
  machine_id?: string;
}

export interface SupervisorResponseMessage {
  type: "SUPERVISOR_RESPONSE";
  escalation_id: number;
  // FIX: Accept Twilio digit responses and derived status strings.
  response?: string;
  actions_executing?: string[] | string;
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
