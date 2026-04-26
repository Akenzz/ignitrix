import type {
  EscalationCreatedResponse,
  EscalationStatusResponse,
} from "@/types/escalation";

export interface EscalateRequest {
  message: string;
  severity: "low" | "medium" | "high" | "critical";
  machineId?: string;
  financialImpactInr?: number;
}

export async function escalate(body: EscalateRequest): Promise<EscalationCreatedResponse> {
  const r = await fetch("/api/escalate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function getEscalationStatus(id: number): Promise<EscalationStatusResponse> {
  const r = await fetch(`/api/escalation/${id}/status`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
