import type { AgentRunResponse } from "@/types/agent";

export async function runAgent(
  agentType: string,
  params: object,
): Promise<AgentRunResponse> {
  const r = await fetch("/api/agent/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agent_type: agentType, params }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
