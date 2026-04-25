import type { SystemHealth, DemoResetResult } from "@/types/system";

// ─── API calls ────────────────────────────────────────────────────────────────

// GET /api/health
// Called on mount to verify Java, Python, and simulator are all reachable
// Called periodically (every 30s) to keep status bar current
export const fetchHealth = async (): Promise<SystemHealth> => {
  const res = await fetch("/api/health");
  return res.json();
};

// POST /api/demo/reset
// Called from reset button in header
// After success: caller must invoke resetDashboard() from systemActions
// then re-fetch fleet, inventory, incidents to repopulate store
export const resetDemo = async (): Promise<DemoResetResult> => {
  const res = await fetch("/api/demo/reset", { method: "POST" });
  return res.json();
};