import type {
  EscalationCreatedResponse,
  EscalationStatusResponse,
} from "@/types/escalation";

function asString(value: unknown): string {
  return value == null ? "" : String(value);
}

function normalizeEscalationStatus(value: unknown): EscalationStatusResponse["status"] {
  const normalized = asString(value).toLowerCase();
  // FIX: Handle backend status variants while preserving frontend's supported status union.
  if (normalized === "approved" || normalized === "conference") {
    return "approved";
  }
  if (normalized === "rejected") {
    return "rejected";
  }
  return "pending";
}

export interface CreateEscalationRequest {
  message: string;
  channel: string;
  supervisorPhone: string;
  incidentId: string;
  financialImpactInr: number;
}

export async function createEscalation(
  req: CreateEscalationRequest,
): Promise<EscalationCreatedResponse> {
  const r = await fetch("/api/escalate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: req.message,
      channel: req.channel,
      supervisor_phone: req.supervisorPhone,
      incident_id: req.incidentId,
      financial_impact_inr: req.financialImpactInr,
    }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Record<string, unknown>;
  return {
    escalationId: Number(data.escalationId ?? data.escalation_id ?? 0),
    callPlaced: Boolean(data.callPlaced ?? data.call_placed ?? false),
  };
}

export async function getEscalationStatus(id: number): Promise<EscalationStatusResponse> {
  const r = await fetch(`/api/escalation/${id}/status`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Record<string, unknown>;
  // FIX: Normalize escalation status payload aliases and status variants.
  return {
    escalationId: Number(data.escalationId ?? data.escalation_id ?? id),
    status: normalizeEscalationStatus(data.status),
    responseAt: data.responseAt == null
      ? data.response_at == null
        ? null
        : asString(data.response_at)
      : asString(data.responseAt),
  };
}
