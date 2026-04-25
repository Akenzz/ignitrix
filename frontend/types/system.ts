// System types
// Covers GET /api/health and POST /api/demo/reset

// ─── Raw shape from GET /api/health ──────────────────────────────────────────
export type SystemHealth = {
  java: "ok" | "error";
  python: "ok" | "error";
  simulator: "ok" | "error";
};

// ─── Raw shape from POST /api/demo/reset ─────────────────────────────────────
export type DemoResetResult = {
  status: "ok" | "error";
  machines_reset: number;
  incidents_resolved: number;
};

// ─── Normalized shape used by store + components ──────────────────────────────
// No normalization needed here — these shapes are simple and flat enough
// to use directly. No camelCase mismatch, no derived fields.

// Overall system status derived from SystemHealth in systemApi.ts
// Used by the status bar component to show a single health indicator
export type SystemStatus = "healthy" | "degraded" | "down";