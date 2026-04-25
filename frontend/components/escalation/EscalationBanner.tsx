"use client";

import { useStore } from "@/store/useStore";

const RESPONSE_CONFIG: Record<
  "approved" | "rejected",
  { label: string; color: string }
> = {
  approved: { label: "✅ Approved — Actions executing", color: "#0f0" },
  rejected: { label: "❌ Rejected — Escalated to manual review", color: "#f80" },
};

export default function EscalationBanner() {
  const escalation = useStore((s) => s.escalation);

  if (!escalation) return null;

  const responseConfig = escalation.response
    ? RESPONSE_CONFIG[escalation.response]
    : null;

  const formattedAmount = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(escalation.financial_impact_inr);

  const formattedTime = new Date(escalation.timestamp).toLocaleTimeString(
    "en-IN",
    { hour: "2-digit", minute: "2-digit", second: "2-digit" }
  );

  return (
    <div
      style={{
        border: "1px solid #f00",
        borderRadius: 4,
        padding: "12px 16px",
        backgroundColor: "#1a0000",
        marginBottom: 20,
      }}
    >
      {/* ── Header row ──────────────────────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
        }}
      >
        <strong style={{ color: "#f44", letterSpacing: 1 }}>
          🚨 ESCALATION — {escalation.escalation_id}
        </strong>
        <span style={{ fontSize: 11, color: "#888" }}>{formattedTime}</span>
      </div>

      {/* ── Message ─────────────────────────────────────────────────────────── */}
      <p style={{ margin: "0 0 8px", color: "#eee", fontSize: 14 }}>
        {escalation.message}
      </p>

      {/* ── Financial impact ────────────────────────────────────────────────── */}
      <div style={{ fontSize: 12, color: "#f80", marginBottom: 8 }}>
        Financial Impact: {formattedAmount}
      </div>

      {/* ── Call status ─────────────────────────────────────────────────────── */}
      <div style={{ fontSize: 12, color: "#aaa", marginBottom: 8 }}>
        {escalation.call_placed
          ? "📞 Supervisor call placed via Twilio"
          : "📵 Call not placed — Twilio not configured"}
      </div>

      {/* ── Supervisor response ─────────────────────────────────────────────── */}
      {responseConfig ? (
        <div>
          <div style={{ fontWeight: "bold", color: responseConfig.color }}>
            {responseConfig.label}
          </div>
          {escalation.responseAt && (
            <div style={{ fontSize: 11, color: "#666", marginTop: 4 }}>
              Responded at:{" "}
              {new Date(escalation.responseAt).toLocaleTimeString("en-IN")}
            </div>
          )}
        </div>
      ) : (
        <div style={{ color: "#aaa", fontSize: 13 }}>
          ⏳ Awaiting supervisor response…
        </div>
      )}
    </div>
  );
}