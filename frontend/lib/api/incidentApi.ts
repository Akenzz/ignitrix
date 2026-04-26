import type { Incident, IncidentStatus } from "@/types/incident";

export async function fetchIncidents(status?: IncidentStatus): Promise<Incident[]> {
  const url = status ? `/api/incidents?status=${status}` : "/api/incidents";
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function fetchOpenIncidents(): Promise<Incident[]> {
  const r = await fetch("/api/incidents/open");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function resolveIncident(id: string): Promise<Incident> {
  const r = await fetch(`/api/incidents/${encodeURIComponent(id)}/resolve`, {
    method: "POST",
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
