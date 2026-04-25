import type { Machine, RawMachine } from "@/types/machine";

// ─── Normalizer ───────────────────────────────────────────────────────────────

export const normalizeMachine = (raw: RawMachine): Machine => ({
  machine_id: raw.machineId,
  name: raw.name,
  type: raw.type,
  status: raw.status,
  health_score: raw.healthScore,
  tooling_type: raw.toolingType,
  location: raw.location,
  anomaly_score: raw.currentAnomalyScore,
  last_updated: new Date().toISOString(), // no timestamp in fleet response — default to now
});

// ─── API calls ────────────────────────────────────────────────────────────────

// GET /api/fleet
// Called on mount and after POST /api/demo/reset
export const fetchFleet = async (): Promise<Machine[]> => {
  const res = await fetch("/api/fleet");
  const raw: RawMachine[] = await res.json();
  return raw.map(normalizeMachine);
};

// GET /api/machine/{id}
// Called when user selects a machine in the fleet panel
export const fetchMachine = async (machineId: string): Promise<Machine> => {
  const res = await fetch(`/api/machine/${machineId}`);
  const raw: RawMachine = await res.json();
  return normalizeMachine(raw);
};