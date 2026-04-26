import type { SystemHealth, DemoResetResponse } from "@/types/system";

function toServiceStatus(value: unknown): "ok" | "down" {
  // FIX: Normalize service status values from backend into strict union values.
  return value === "ok" ? "ok" : "down";
}

export async function fetchHealth(): Promise<SystemHealth> {
  const r = await fetch("/api/health");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Record<string, unknown>;
  // FIX: Tolerate both java/json naming variants while returning strict SystemHealth.
  return {
    java: toServiceStatus(data.java),
    python: toServiceStatus(data.python),
    simulator: toServiceStatus(data.simulator),
  };
}

export async function resetDemo(): Promise<DemoResetResponse> {
  const r = await fetch("/api/demo/reset", { method: "POST" });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Record<string, unknown>;
  // FIX: Normalize reset response aliases to the frontend's canonical snake_case contract.
  return {
    status: String(data.status ?? "unknown"),
    machines_reset: Number(data.machines_reset ?? data.machinesReset ?? 0),
    incidents_resolved: Number(data.incidents_resolved ?? data.incidentsResolved ?? 0),
  };
}
