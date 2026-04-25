// Escalation types
// Backend has two escalation endpoints with different shapes — both are captured here.

// ─── Raw shape from POST /api/escalate ───────────────────────────────────────
export type RawEscalationCreated = {
  escalationId: number;          // backend sends number, not string
  callPlaced: boolean;           // true if Twilio call was triggered
};

// ─── Raw shape from GET /api/escalation/{id}/status ──────────────────────────
export type RawEscalationStatus = {
  escalationId: number;
  status: "pending" | "approved" | "rejected";
  responseAt: string | null;     // ISO timestamp of supervisor response, null if pending
};

// ─── Raw shape from ESCALATION_PLACED WebSocket event ────────────────────────
// Backend broadcasts this after escalation is created
// message + financialImpact come from the incident that triggered escalation
export type RawEscalationEvent = {
  escalationId: number;
  message: string;
  financialImpactInr: number;    // camelCase — matches backend
  callPlaced: boolean;
  timestamp: string;
};

// ─── Normalized shape used by store + components ──────────────────────────────
// wsHandler.ts normalizes RawEscalationEvent → Escalation
// escalationApi.ts normalizes RawEscalationStatus → Partial<Escalation> for polling updates

export type Escalation = {
  escalation_id: string;         // normalized: number → string ("1" → "ESC-1" for display)
  message: string;
  response: "approved" | "rejected" | null;  // null = pending
  responseAt: string | null;     // null until supervisor acts — needed for audit trail
  financial_impact_inr: number;
  call_placed: boolean;          // show "📞 Call placed" in banner
  timestamp: string;
};