import {
  fetchOpenIncidents,
  resolveIncident as apiResolveIncident,
} from "@/lib/api/incidentApi";
import { useStore } from "@/store/useStore";
import type { Incident } from "@/types/incident";

export async function loadOpenIncidents(): Promise<void> {
  const incidents = await fetchOpenIncidents();
  useStore.getState().setIncidents(incidents);
}

export function setIncidents(incidents: Incident[]): void {
  useStore.getState().setIncidents(incidents);
}

export function resolveIncident(incidentId: string): void {
  useStore.getState().resolveIncident(incidentId);
}

export async function resolveIncidentRemote(incidentId: string): Promise<void> {
  const updated = await apiResolveIncident(incidentId);
  useStore.getState().resolveIncident(updated.incidentId);
}
