import type { Machine } from "@/types/machine";

const MACHINE_STATUSES = new Set(["running", "maintenance", "halted", "idle"]);

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asString(value: unknown): string {
  return value == null ? "" : String(value);
}

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function toMachine(raw: Record<string, unknown>): Machine {
  const statusCandidate = asString(raw.status).toLowerCase();
  // FIX: Canonicalize mixed snake_case/camelCase machine payloads into strict frontend shape.
  return {
    machineId: asString(raw.machineId ?? raw.machine_id),
    name: asString(raw.name),
    type: asString(raw.type),
    status: MACHINE_STATUSES.has(statusCandidate)
      ? (statusCandidate as Machine["status"])
      : "idle",
    healthScore: clampUnit(asNumber(raw.healthScore ?? raw.health_score, 0)),
    toolingType: asString(raw.toolingType ?? raw.tooling_type),
    location: asString(raw.location),
    currentAnomalyScore: clampUnit(
      asNumber(raw.currentAnomalyScore ?? raw.current_anomaly_score, 0),
    ),
  };
}

export async function fetchFleet(): Promise<Machine[]> {
  const r = await fetch("/api/fleet");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.json();
  const rows = Array.isArray(data)
    ? data
    : Array.isArray((data as { machines?: unknown[] }).machines)
      ? (data as { machines: unknown[] }).machines
      : [];
  // FIX: Support both direct array and wrapped { machines } responses.
  const machines = rows
    .filter((row): row is Record<string, unknown> => !!row && typeof row === "object")
    .map(toMachine);
  // FIX: Diagnostic — confirm the backend returns distinct values per machine.
  console.log(
    "[Fleet]",
    machines.length,
    "machines:",
    machines.map((m) => ({
      id: m.machineId,
      health: m.healthScore,
      anomaly: m.currentAnomalyScore,
    })),
  );
  return machines;
}

export async function fetchMachine(id: string): Promise<Machine> {
  const r = await fetch(`/api/machine/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Record<string, unknown>;
  // FIX: Normalize single-machine response to the same canonical shape as fleet rows.
  return toMachine(data);
}
