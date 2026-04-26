export type AgentType =
  | "maintenance"
  | "production"
  | "supply_chain"
  | "orchestrator"
  | "supervisor";

export interface AgentLog {
  // FIX: Restrict agent logs to known agent types for consistent badge rendering.
  agentType: AgentType;
  reasoningTrace: string;
  actionsTaken: string[];
  incidentId: string;
  timestamp: string;
}

export interface AgentRunResponse {
  agent_type: string;
  input_summary: string;
  reasoning_trace: string;
  actions_taken: string;
}

export interface AgentRunResult {
  agentType: AgentType;
  inputSummary: string;
  reasoningTrace: string;
  actionsTaken: string[];
}
