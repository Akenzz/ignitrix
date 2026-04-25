import type { Escalation } from "@/types/escalation";
import { useStore } from "@/store/useStore";

// Called by wsHandler on ESCALATION_PLACED event
export const placeEscalation = (escalation: Escalation): void => {
  useStore.getState().setEscalation(escalation);
};

// Called by wsHandler on SUPERVISOR_RESPONSE event
// AND by escalationApi polling loop when status changes from pending
// responseAt is ISO timestamp from backend, null if still pending
export const handleSupervisorResponse = (
  response: Escalation["response"],
  responseAt: string | null
): void => {
  useStore.getState().updateEscalationResponse(response, responseAt);
};

// Called by wsHandler on INCIDENT_RESOLVED event after 5s delay
export const dismissEscalation = (): void => {
  useStore.getState().clearEscalation();
};