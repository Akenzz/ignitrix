export type AgentType =
  | "maintenance"
  | "production"
  | "supply_chain"
  | "orchestrator"
  | "supervisor";

export interface AgentLog {
  agentType: string;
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
