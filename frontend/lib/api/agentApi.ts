import type { AgentLog, RawAgentLog } from "@/types/agent";

// ─── Normalizer ───────────────────────────────────────────────────────────────
// Converts raw backend shape → normalized shape used by store + components
// Called in fetchAgentLogs AND in wsHandler on AGENT_ACTION event

export const normalizeAgentLog = (raw: RawAgentLog): AgentLog => {
  let actions: string[] = [];

  try {
    actions = JSON.parse(raw.actions_taken);
  } catch {
    // backend sent a plain string instead of JSON array — wrap it
    actions = [raw.actions_taken];
  }

  return {
    agent_type: raw.agent_type,
    reasoning_trace: [raw.reasoning_trace], // backend sends single string
    actions_taken: actions,
    incident_id: raw.incident_id ?? "N/A",
    timestamp: raw.timestamp ?? new Date().toISOString(),
  };
};

// ─── API calls ────────────────────────────────────────────────────────────────

// TODO: Replace with GET /api/agents/logs once endpoint exists
// Backend readme does not document a log fetch endpoint yet —
// logs arrive via AGENT_ACTION WebSocket in the meantime
export const fetchAgentLogs = async (): Promise<AgentLog[]> => {
  // TODO: const res = await fetch("/api/agents/logs");
  // TODO: const raw: RawAgentLog[] = await res.json();
  // TODO: return raw.map(normalizeAgentLog);
  return [];
};

// TODO: Replace with POST /api/agent/run
// Only needed if you add a manual "Run Agent" debug button
// Normal flow: backend runs agents automatically, pushes AGENT_ACTION via WS
export const runAgent = async (machineId: string): Promise<AgentLog> => {
  const res = await fetch("/api/agent/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ machine_id: machineId }),
  });
  const raw: RawAgentLog = await res.json();
  return normalizeAgentLog(raw);
};