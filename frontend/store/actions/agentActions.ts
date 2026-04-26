import { useStore } from "@/store/useStore";
import type { AgentLog } from "@/types/agent";

export function appendAgentLog(log: AgentLog): void {
  useStore.getState().appendAgentLog(log);
}

export function setAgentLogs(logs: AgentLog[]): void {
  useStore.getState().setAgentLogs(logs);
}
