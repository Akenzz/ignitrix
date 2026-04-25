import type { Incident } from "@/types/incident";
import { useStore } from "@/store/useStore";

// Called by incidentApi on initial load
export const loadIncidents = (incidents: Incident[]): void => {
  useStore.getState().setIncidents(incidents);
};

// Called by incidentApi after POST /api/incidents/{id}/resolve succeeds
export const markIncidentResolved = (incidentId: string): void => {
  useStore.getState().resolveIncident(incidentId);
};