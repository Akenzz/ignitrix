import type {
  Escalation,
  RawEscalationEvent,
  RawEscalationStatus,
} from "@/types/escalation";

// ─── Normalizers ──────────────────────────────────────────────────────────────

// Called in wsHandler on ESCALATION_PLACED event
export const normalizeEscalation = (raw: RawEscalationEvent): Escalation => ({
  escalation_id: `ESC-${raw.escalationId}`,
  message: raw.message,
  response: null,           // always pending at creation time
  responseAt: null,
  financial_impact_inr: raw.financialImpactInr,
  call_placed: raw.callPlaced,
  timestamp: raw.timestamp,
});

// Called in polling loop after GET /api/escalation/{id}/status
// Returns only the fields that change — merged into existing escalation in store
export const normalizeEscalationStatus = (
  raw: RawEscalationStatus
): Pick<Escalation, "response" | "responseAt"> => ({
  response: raw.status === "pending" ? null : raw.status,
  responseAt: raw.responseAt,
});

// ─── API calls ────────────────────────────────────────────────────────────────

// GET /api/escalation/{id}/status
// Called in polling loop after ESCALATION_PLACED — fallback if SUPERVISOR_RESPONSE
// WebSocket event is missed
export const fetchEscalationStatus = async (
  escalationId: number
): Promise<ReturnType<typeof normalizeEscalationStatus>> => {
  const res = await fetch(`/api/escalation/${escalationId}/status`);
  const raw: RawEscalationStatus = await res.json();
  return normalizeEscalationStatus(raw);
};

// POST /api/escalate
// Not called by frontend in normal flow — backend triggers escalation automatically
// Only wire this to a manual button for demo purposes
export const triggerEscalation = async (
  incidentId: string
): Promise<{ escalationId: number; callPlaced: boolean }> => {
  const res = await fetch("/api/escalate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ incident_id: incidentId }),
  });
  return res.json();
};

// ─── Polling helper ───────────────────────────────────────────────────────────
// Polls GET /api/escalation/{id}/status every 4 seconds until resolved
// Call this in wsHandler after ESCALATION_PLACED if you want polling as fallback
// Returns a cleanup function — call it to stop polling (use in useEffect return)

export const startEscalationPolling = (
  escalationId: number,
  onUpdate: (data: ReturnType<typeof normalizeEscalationStatus>) => void
): (() => void) => {
  const interval = setInterval(async () => {
    try {
      const data = await fetchEscalationStatus(escalationId);
      onUpdate(data);

      // Stop polling once supervisor has responded
      if (data.response !== null) {
        clearInterval(interval);
      }
    } catch (err) {
      console.error("[Polling] Failed to fetch escalation status:", err);
    }
  }, 4000);

  // Return cleanup so caller can stop polling on unmount or resolution
  return () => clearInterval(interval);
};