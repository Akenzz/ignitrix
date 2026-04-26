import type { SystemHealth, DemoResetResponse } from "@/types/system";

export async function fetchHealth(): Promise<SystemHealth> {
  const r = await fetch("/api/health");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function resetDemo(): Promise<DemoResetResponse> {
  const r = await fetch("/api/demo/reset", { method: "POST" });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
