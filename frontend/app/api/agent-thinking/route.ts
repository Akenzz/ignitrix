// Streams Groq's chat-completion output back to the browser as plain
// "data: {...}\n\n" SSE frames so the agent activity panel can render
// the model's thinking token-by-token (like Gemini's reasoning display).
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";

interface RequestBody {
  prompt: string;
  context?: string;
}

const SYSTEM_PROMPT = `You are the Reasoning Stream of BharatAuto ColdGuard, an autonomous manufacturing operations system.
You are continuously observing a 12-machine CNC plant. You think out loud in plain prose — no markdown,
no bullet points, no headers, no preambles. Every sentence reflects what you are noticing right now and
what you might do next. Stay terse, operational, and confident. Maximum 4 sentences per thought.`;

export async function POST(request: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return new Response("GROQ_API_KEY missing", { status: 500 });
  }

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return new Response("invalid json", { status: 400 });
  }

  const userPrompt = body.context
    ? `LIVE DASHBOARD CONTEXT:\n${body.context}\n\nFOCUS:\n${body.prompt}`
    : body.prompt;

  const groqResponse = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      temperature: 0.4,
      max_tokens: 220,
      stream: true,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!groqResponse.ok || !groqResponse.body) {
    const text = await groqResponse.text().catch(() => "");
    return new Response(`Groq HTTP ${groqResponse.status}: ${text}`, {
      status: 502,
    });
  }

  // Forward Groq's SSE stream straight through. No buffering — the browser
  // sees tokens as soon as Groq emits them.
  return new Response(groqResponse.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
