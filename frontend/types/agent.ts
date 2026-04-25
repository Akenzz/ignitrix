// Agent types as returned by the backend (POST /api/agent/run, AGENT_ACTION WebSocket)
// Do NOT change these to match UI preferences — they must match backend strings exactly.

export type AgentType =
  | "maintenance"
  | "production"
  | "supply_chain"
  | "orchestrator"
  | "supervisor";

// ─── Raw shape from backend ───────────────────────────────────────────────────
// reasoning_trace → plain string (backend sends one block of text)
// actions_taken   → JSON-encoded string e.g. "[\"get_machine_status\"]"
// Normalization happens in wsHandler.ts / agentApi.ts — never in components

export type RawAgentLog = {
  agent_type: AgentType;
  input_summary?: string;        // present on POST /api/agent/run, absent on WS
  reasoning_trace: string;       // single string from backend
  actions_taken: string;         // JSON-encoded string array from backend
  incident_id?: string;          // optional — not all agent runs tie to an incident
  timestamp?: string;
};

// ─── Normalized shape used by store + components ──────────────────────────────
// wsHandler.ts and agentApi.ts are responsible for converting RawAgentLog → AgentLog
// Components and the store only ever see this shape

export type AgentLog = {
  agent_type: AgentType;
  reasoning_trace: string[];     // normalized: split into array
  actions_taken: string[];       // normalized: parsed from JSON string
  incident_id: string;           // normalized: defaulted to "N/A" if missing
  timestamp: string;             // normalized: defaulted to Date.now() if missing
};