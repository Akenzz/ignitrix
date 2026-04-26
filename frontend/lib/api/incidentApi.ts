import type { Incident, IncidentStatus } from "@/types/incident";

const SEVERITY_VALUES = new Set(["low", "medium", "high", "critical"]);
const STATUS_VALUES = new Set(["open", "resolved"]);

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asString(value: unknown): string {
  return value == null ? "" : String(value);
}

function toIncident(raw: Record<string, unknown>): Incident {
  const severityValue = asString(raw.severity).toLowerCase();
  const statusValue = asString(raw.status).toLowerCase();
  // FIX: Normalize mixed incident payload variants and clamp invalid enum values.
  return {
    incidentId: asString(raw.incidentId ?? raw.incident_id ?? raw.id),
    type: asString(raw.type),
    machineId: asString(raw.machineId ?? raw.machine_id),
    severity: SEVERITY_VALUES.has(severityValue)
      ? (severityValue as Incident["severity"])
      : "medium",
    status: STATUS_VALUES.has(statusValue)
      ? (statusValue as IncidentStatus)
      : "open",
    financialImpactInr: asNumber(raw.financialImpactInr ?? raw.financial_impact_inr, 0),
    agentType: asString(raw.agentType ?? raw.agent_type),
  };
}

function toIncidentList(data: unknown): Incident[] {
  const rows = Array.isArray(data)
    ? data
    : Array.isArray((data as { incidents?: unknown[] }).incidents)
      ? (data as { incidents: unknown[] }).incidents
      : [];
  return rows
    .filter((row): row is Record<string, unknown> => !!row && typeof row === "object")
    .map(toIncident);
}

export async function fetchIncidents(status?: IncidentStatus): Promise<Incident[]> {
  const url = status ? `/api/incidents?status=${status}` : "/api/incidents";
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.json();
  // FIX: Guarantee typed incident arrays regardless of response wrapper shape.
  return toIncidentList(data);
}

export async function fetchOpenIncidents(): Promise<Incident[]> {
  const r = await fetch("/api/incidents/open");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.json();
  // FIX: Reuse canonical list normalization for open incident endpoint.
  return toIncidentList(data);
}

export async function resolveIncident(id: string): Promise<Incident> {
  const r = await fetch(`/api/incidents/${encodeURIComponent(id)}/resolve`, {
    method: "POST",
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Record<string, unknown>;
  // FIX: Normalize resolved incident payload into shared Incident interface.
  return toIncident(data);
}
