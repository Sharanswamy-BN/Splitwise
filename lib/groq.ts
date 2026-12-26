import { CODEBOOK_PROMPT, type CodebookLabel } from "./codebook";

const DEFAULT_MODEL = "openai/gpt-oss-120b";
const FALLBACK_MODEL = "openai/gpt-oss-20b";

export async function groqLabel(text: string): Promise<{
  label: CodebookLabel;
  model: string;
  fallback: boolean;
}> {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    throw new Error("NO_KEY");
  }
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  try {
    const label = await callGroq(key, model, text);
    return { label, model, fallback: false };
  } catch {
    const label = await callGroq(key, FALLBACK_MODEL, text);
    return { label, model: FALLBACK_MODEL, fallback: true };
  }
}

async function callGroq(
  key: string,
  model: string,
  text: string
): Promise<CodebookLabel> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: CODEBOOK_PROMPT },
        {
          role: "user",
          content: `Code this public post. Do not store it. Text:\n\n${text.slice(0, 6000)}`,
        },
      ],
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err.slice(0, 300));
  }
  const data = await res.json();
  const raw = data.choices?.[0]?.message?.content;
  if (!raw) throw new Error("empty");
  const parsed = JSON.parse(raw) as CodebookLabel;
  parsed.confidence = Number(parsed.confidence ?? 0);
  parsed.needs_review = parsed.confidence < 0.6;
  return parsed;
}

export async function groqAsk(
  question: string,
  snippets: { id: string; text: string; source: string }[]
) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("NO_KEY");
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  const context = snippets
    .map((s, i) => `[${i + 1}] id=${s.id} source=${s.source}\n${s.text}`)
    .join("\n\n");
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You answer only from the numbered evidence snippets about Splitwise / splitting expenses.
Return JSON: { "answer": string, "cite_ids": string[], "uncertain": boolean }
If the snippets are not enough, set uncertain true and say what is missing.
Never recommend funds, never tell anyone to chase a debtor with automated nudges, never invent quotes.
Cite snippet ids in cite_ids.`,
        },
        {
          role: "user",
          content: `Question: ${question}\n\nEvidence:\n${context}`,
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return {
    model,
    ...(JSON.parse(data.choices?.[0]?.message?.content || "{}") as {
      answer: string;
      cite_ids: string[];
      uncertain: boolean;
    }),
  };
}
