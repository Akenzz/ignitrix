import { NextResponse } from "next/server";

// Server-side route that calls Groq with the cascade context + ChromaDB recall
// and returns the model's reasoning. Mirrors the Python agent_runtime.py flow.
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";

interface RequestBody {
  cascadeContext: string;
  memoryRecall: string;
}

const SYSTEM_PROMPT = `You are the Supervisor Agent for BharatAuto ColdGuard, an AI manufacturing operations system.
You have just received a critical escalation. You also have access to learnings retrieved from ChromaDB
(past resolved incidents on the same plant). Your job:

1. Acknowledge what you learned from the historical recall in 1 sentence.
2. State the cascade you are responding to in 1 sentence.
3. Decide the next 3 actions in priority order, citing the lessons that justify each.

Be terse and operational. Output plain text only — no markdown, no headers, no bullets, no preamble.
Maximum 5 sentences.`;

export async function POST(request: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GROQ_API_KEY missing on server" },
      { status: 500 },
    );
  }

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const userPrompt = `CHROMADB MEMORY RECALL:\n${body.memoryRecall}\n\nCURRENT CASCADE:\n${body.cascadeContext}`;

  const groqResponse = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      temperature: 0.2,
      max_tokens: 320,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!groqResponse.ok) {
    const text = await groqResponse.text();
    return NextResponse.json(
      { error: `Groq HTTP ${groqResponse.status}: ${text}` },
      { status: 502 },
    );
  }

  const data = (await groqResponse.json()) as {
    choices?: { message?: { content?: string } }[];
    model?: string;
  };

  const reasoning = data.choices?.[0]?.message?.content?.trim() ?? "";
  return NextResponse.json({
    reasoning,
    model: data.model ?? DEFAULT_MODEL,
  });
}
