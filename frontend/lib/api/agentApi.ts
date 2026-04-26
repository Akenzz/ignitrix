import type { AgentRunResponse, AgentRunResult, AgentType } from "@/types/agent";

function parseActionsTaken(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((entry) => String(entry));
  }
  if (typeof raw !== "string") {
    return [];
  }
  try {
    // FIX: Parse JSON-encoded actions before they can leak into UI/store as raw strings.
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((entry) => String(entry)) : [];
  } catch {
    return [];
  }
}

export async function runAgent(
  agentType: AgentType,
  params: Record<string, unknown>,
): Promise<AgentRunResult> {
  const r = await fetch("/api/agent/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agent_type: agentType, params }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as AgentRunResponse;
  // FIX: Normalize snake_case transport response to the frontend's camelCase domain contract.
  return {
    agentType: agentType,
    inputSummary: String(data.input_summary ?? ""),
    reasoningTrace: String(data.reasoning_trace ?? ""),
    actionsTaken: parseActionsTaken(data.actions_taken),
  };
}
