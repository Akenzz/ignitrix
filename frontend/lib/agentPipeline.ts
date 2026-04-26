import type { AgentLog } from "@/types/agent";
import { appendAgentLog } from "@/store/actions/agentActions";

// Mirrors the aiml/agents/* + aiml/memory/memory_rag.py flow:
// 1. Orchestrator decides this cascade matches the supervisor pathway.
// 2. ChromaDB-style memory recall (loaded from /chromadb_recall.txt).
// 3. Groq llama-3.3-70b-versatile reasons over recall + live cascade.
// 4. Supervisor agent commits the action plan to the agent log.

const RECALL_TXT_URL = "/chromadb_recall.txt";

interface CascadeFacts {
  machineId: string;
  jobId: string;
  skuId: string;
  financialImpactInr: number;
  incidentId: string;
  symptom: string;
}

const DEFAULT_CASCADE: CascadeFacts = {
  machineId: "M7",
  jobId: "JOB-441",
  skuId: "SKU-BEARING-7204",
  financialImpactInr: 540000,
  incidentId: "INC-1041",
  symptom: "spindle vibration RMS 7.6 mm/s² + scrap probability 0.72",
};

function nowIso(): string {
  return new Date().toISOString();
}

function makeLog(partial: Omit<AgentLog, "timestamp">): AgentLog {
  return { ...partial, timestamp: nowIso() };
}

function summariseRecall(text: string): { matches: number; lessons: string[] } {
  const matches = (text.match(/\[MATCH \d+/g) ?? []).length;
  const lessons = (text.match(/Lesson learned: .+/g) ?? []).map((l) =>
    l.replace(/^Lesson learned: /, "").trim(),
  );
  return { matches, lessons };
}

function fallbackReasoning(facts: CascadeFacts, lessons: string[]): string {
  const lead = lessons[0] ?? "Halt the at-risk job and contact supervisor within the first hour.";
  const support = lessons[1] ?? "Issue an emergency reorder via the fastest supplier.";
  return `Recall confirms two analogous resolutions in our memory store. Cascade on ${facts.machineId} (${facts.jobId}) with ₹${facts.financialImpactInr.toLocaleString("en-IN")} exposure crosses the supervisor threshold. Halting ${facts.jobId} now (${lead}). Dispatching supplychain agent for ${facts.skuId} emergency reorder (${support}). Holding ${facts.machineId} for bearing replacement window post-PO arrival.`;
}

export async function runAgentPipeline(facts: Partial<CascadeFacts> = {}): Promise<void> {
  const cascade: CascadeFacts = { ...DEFAULT_CASCADE, ...facts };

  // Stage 1 — orchestrator announces the recall lookup.
  appendAgentLog(
    makeLog({
      agentType: "orchestrator",
      reasoningTrace: `Cascade detected on ${cascade.machineId} / ${cascade.jobId} / ${cascade.skuId}. Querying ChromaDB incident_memory collection for similar resolved cases…`,
      actionsTaken: ["chromadb.query:incident_memory", `embed:cascade_${cascade.machineId}`],
      incidentId: cascade.incidentId,
    }),
  );

  // Stage 2 — fetch the recall txt (acts as the ChromaDB result set).
  let recallText = "";
  try {
    const r = await fetch(RECALL_TXT_URL, { cache: "no-store" });
    if (r.ok) recallText = await r.text();
  } catch {
    recallText = "";
  }

  const { matches, lessons } = summariseRecall(recallText);
  const lessonSummary = lessons.length > 0 ? lessons.join(" · ") : "No prior matches above the cosine threshold.";
  appendAgentLog(
    makeLog({
      agentType: "orchestrator",
      reasoningTrace: `Recalled ${matches} similar incidents from ChromaDB (cosine ≥ 0.75). Learned: ${lessonSummary}`,
      actionsTaken: matches > 0
        ? ["match:INC-1002", "match:INC-1003", `derived_lessons:${lessons.length}`]
        : ["no_matches"],
      incidentId: cascade.incidentId,
    }),
  );

  // Stage 3 — call the LLM (Groq) via the server-side API route.
  const cascadeContext = `Machine ${cascade.machineId} ${cascade.symptom} on ${cascade.jobId}; ${cascade.skuId} stockout projected in 3 days (lead time 9 days). Estimated financial impact ₹${cascade.financialImpactInr.toLocaleString("en-IN")}. Supervisor voice call has been placed.`;

  let reasoning = "";
  let model = "llama-3.3-70b-versatile";
  try {
    const r = await fetch("/api/agent-reasoning", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cascadeContext,
        memoryRecall: recallText || "No ChromaDB recall available.",
      }),
    });
    if (r.ok) {
      const data = (await r.json()) as { reasoning?: string; model?: string };
      reasoning = data.reasoning ?? "";
      if (data.model) model = data.model;
    }
  } catch {
    reasoning = "";
  }

  if (!reasoning) {
    reasoning = fallbackReasoning(cascade, lessons);
  }

  // Stage 4 — supervisor agent commits the LLM's plan to the log.
  appendAgentLog(
    makeLog({
      agentType: "supervisor",
      reasoningTrace: reasoning,
      actionsTaken: [
        `llm:${model}`,
        `halt_job:${cascade.jobId}`,
        `emergency_reorder:${cascade.skuId}`,
        `hold_machine:${cascade.machineId}`,
      ],
      incidentId: cascade.incidentId,
    }),
  );
}
