import type { AgentLog } from "@/types/agent";
import { useStore } from "@/store/useStore";

// Called by wsHandler on AGENT_ACTION event
// log is already normalized (RawAgentLog → AgentLog) before this is called
export const addAgentLog = (log: AgentLog): void => {
  useStore.getState().prependLog(log);
};

// Called by agentApi on initial load
export const loadAgentLogs = (logs: AgentLog[]): void => {
  useStore.getState().setLogs(logs);
};