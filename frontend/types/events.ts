// Frozen after initial commit — coordinate with Person 2 before changing.

import type { SensorReadings, MLScores } from './machine';

export interface SensorUpdateEvent {
  type: 'SENSOR_UPDATE';
  timestamp: string;
  machine_id: string;
  readings: SensorReadings;
  ml_scores: MLScores;
  active_job_id: string | null;
  active_job: string | null;
}

export interface AgentAction {
  tool: string;
  arguments: Record<string, unknown>;
  result: Record<string, unknown>;
}

export interface AgentActionEvent {
  type: 'AGENT_ACTION';
  timestamp: string;
  agent_type: 'maintenance' | 'production' | 'supplychain' | 'orchestrator';
  machine_id?: string;
  job_id?: string;
  sku_id?: string;
  reasoning_trace: string;
  actions_taken: AgentAction[];
  status: 'completed' | 'fallback' | 'max_iterations_reached';
}

export interface EscalationPlacedEvent {
  type: 'ESCALATION_PLACED';
  timestamp: string;
  incident_id: string;
  machine_id?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  financial_impact_inr?: number;
}

export interface IncidentResolvedEvent {
  type: 'INCIDENT_RESOLVED';
  timestamp: string;
  incident_id: string;
  resolution: string;
}

export interface SupervisorResponseEvent {
  type: 'SUPERVISOR_RESPONSE';
  timestamp: string;
  escalation_id: string;
  approved: boolean;
  message?: string;
}

export type WsEvent =
  | SensorUpdateEvent
  | AgentActionEvent
  | EscalationPlacedEvent
  | IncidentResolvedEvent
  | SupervisorResponseEvent;
