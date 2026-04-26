import { useStore } from "@/store/useStore";
import type { Escalation, EscalationStatus } from "@/types/escalation";

export function setEscalation(esc: Escalation): void {
  useStore.getState().setEscalation(esc);
}

export function updateEscalationStatus(id: number, status: EscalationStatus): void {
  useStore.getState().updateEscalationStatus(id, status);
}

export function clearEscalation(): void {
  useStore.getState().clearEscalation();
}
