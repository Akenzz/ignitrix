export type EscalationStatus = "pending" | "approved" | "rejected";

export interface Escalation {
  escalationId: number;
  message: string;
  financialImpactInr: number;
  timestamp: string;
  status: EscalationStatus;
  callPlaced: boolean;
  machineId?: string;
}

export interface EscalationStatusResponse {
  escalationId: number;
  status: EscalationStatus;
  responseAt: string | null;
}

export interface EscalationCreatedResponse {
  escalationId: number;
  callPlaced: boolean;
}
