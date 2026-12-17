const Groq = require("groq-sdk");

let client;
const model = () =>
  process.env.OPENROUTER_MODEL ||
  process.env.GROQ_MODEL ||
  "openai/gpt-oss-120b";

// OpenRouter is OpenAI-compatible, so it is called directly over fetch:
// groq-sdk appends Groq's own /openai/v1 path suffix, which OpenRouter does not serve.
const configured = () => Boolean(process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY);
const usingOpenRouter = () => Boolean(process.env.OPENROUTER_API_KEY);

async function complete(messages) {
  if (usingOpenRouter()) {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "DealPulse",
      },
      body: JSON.stringify({
        model: model(),
        temperature: 0.3,
        max_tokens: 3000,
        response_format: { type: "json_object" },
        messages,
      }),
      signal: AbortSignal.timeout(60000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `OpenRouter responded ${res.status}`);
    }
    return data.choices?.[0]?.message?.content || "";
  }

  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set in server/.env");
  client ??= new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 60000, maxRetries: 2 });
  const res = await client.chat.completions.create({
    model: model(),
    temperature: 0.3,
    max_completion_tokens: 3000,
    response_format: { type: "json_object" },
    ...(model().includes("gpt-oss") && { reasoning_effort: "low" }),
    messages,
  });
  return res.choices[0]?.message?.content || "";
}

async function askJSON(system, user) {
  const messages = [
    { role: "system", content: `${system}\nReply with one valid JSON object only.` },
    { role: "user", content: user },
  ];
  let text;
  try {
    text = await complete(messages);
  } catch (e) {
    throw Object.assign(new Error(`LLM request failed: ${e.message}`), { status: 502 });
  }
  const clean = text.replace(/<\/?think>/g, "");
  try {
    return JSON.parse(clean.slice(clean.indexOf("{"), clean.lastIndexOf("}") + 1));
  } catch {
    throw Object.assign(new Error("Model returned invalid JSON. Try again."), { status: 502 });
  }
}

module.exports = { askJSON, model, configured, usingOpenRouter };
