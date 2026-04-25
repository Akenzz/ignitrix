// Machine types
// Backend sends camelCase from GET /api/fleet and GET /api/machine/{id}

// ─── Raw shape from GET /api/fleet ───────────────────────────────────────────
export type RawMachine = {
  machineId: string;
  name: string;
  type: string;
  status: "running" | "idle" | "fault";
  healthScore: number;           // 0.0 – 1.0
  toolingType: string;
  location: string;
  currentAnomalyScore: number;   // 0.0 – 1.0, higher = more anomalous
};

// ─── Raw shape from SENSOR_UPDATE WebSocket event ────────────────────────────
// Partial update — only changed sensor values are sent, not full machine object
export type RawSensorUpdate = {
  machineId: string;
  healthScore?: number;
  currentAnomalyScore?: number;
  status?: "running" | "idle" | "fault";
  timestamp: string;
};

// ─── Normalized shape used by store + components ──────────────────────────────
// fleetApi.ts normalizes RawMachine → Machine
// wsHandler.ts applies RawSensorUpdate as a partial patch via updateMachine()

export type Machine = {
  machine_id: string;
  name: string;
  type: string;
  status: "running" | "idle" | "fault";
  health_score: number;
  tooling_type: string;
  location: string;
  anomaly_score: number;
  last_updated: string;          // timestamp of last sensor update
};