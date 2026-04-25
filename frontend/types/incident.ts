// Incident types
// Backend sends camelCase from GET /api/incidents and GET /api/incidents/open

export type IncidentSeverity = "low" | "medium" | "high";
export type IncidentStatus = "open" | "resolved";

// ─── Raw shape from GET /api/incidents and GET /api/incidents/open ────────────
export type RawIncident = {
  incidentId: string;
  type: string;
  machineId: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  financialImpactInr: number;
  agentType: string;
};

// ─── Normalized shape used by store + components ──────────────────────────────
// incidentApi.ts normalizes RawIncident → Incident

export type Incident = {
  incident_id: string;
  type: string;
  machine_id: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  financial_impact_inr: number;
  agent_type: string;
};