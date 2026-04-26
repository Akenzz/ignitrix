export type Severity = "low" | "medium" | "high" | "critical";
export type IncidentStatus = "open" | "resolved";

export interface Incident {
  incidentId: string;
  type: string;
  machineId: string;
  severity: Severity;
  status: IncidentStatus;
  financialImpactInr: number;
  agentType: string;
}
