import relevant from "@/data/relevant.json";
import { groqAsk } from "@/lib/groq";
import { NextResponse } from "next/server";
import examples from "@/data/examples.json";
import type { CorpusItem } from "@/lib/aggregate";

const items = relevant as CorpusItem[];

function retrieve(q: string, n = 8) {
  const terms = q.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  const scored = items.map((i) => {
    const hay = i.text.toLowerCase();
    let s = 0;
    for (const t of terms) if (hay.includes(t)) s++;
    return { i, s };
  });
  scored.sort((a, b) => b.s - a.s);
  return scored
    .filter((x) => x.s > 0)
    .slice(0, n)
    .map((x) => ({ id: x.i.id, text: x.i.text, source: x.i.source }));
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const question = String(body.question || "").trim();
  if (question.length < 8) {
    return NextResponse.json({ error: "Ask a longer question." }, { status: 400 });
  }
  const snippets = retrieve(question);
  try {
    const answer = await groqAsk(question, snippets);
    return NextResponse.json({ ...answer, snippets });
  } catch {
    return NextResponse.json({
      fallback: true,
      ...examples.savedAsk,
      snippets: snippets.slice(0, 3),
      note: "Groq unavailable. Saved example answer shown.",
    });
  }
}
