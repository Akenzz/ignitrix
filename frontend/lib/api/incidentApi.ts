import type { Incident, RawIncident } from "@/types/incident";

// ─── Normalizer ───────────────────────────────────────────────────────────────

export const normalizeIncident = (raw: RawIncident): Incident => ({
  incident_id: raw.incidentId,
  type: raw.type,
  machine_id: raw.machineId,
  severity: raw.severity,
  status: raw.status,
  financial_impact_inr: raw.financialImpactInr,
  agent_type: raw.agentType,
});

// ─── API calls ────────────────────────────────────────────────────────────────

// GET /api/incidents
// Called if you add an incident history panel
export const fetchIncidents = async (): Promise<Incident[]> => {
  const res = await fetch("/api/incidents");
  const raw: RawIncident[] = await res.json();
  return raw.map(normalizeIncident);
};

// GET /api/incidents/open
// Called on mount — only open incidents are shown in the dashboard
export const fetchOpenIncidents = async (): Promise<Incident[]> => {
  const res = await fetch("/api/incidents/open");
  const raw: RawIncident[] = await res.json();
  return raw.map(normalizeIncident);
};

// POST /api/incidents/{id}/resolve
// Called after supervisor approves via escalation
// OR from a manual resolve button on the incident
export const resolveIncident = async (incidentId: string): Promise<void> => {
  await fetch(`/api/incidents/${incidentId}/resolve`, {
    method: "POST",
  });
};