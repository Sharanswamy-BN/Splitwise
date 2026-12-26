import { groqLabel } from "@/lib/groq";
import { NextResponse } from "next/server";
import examples from "@/data/examples.json";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const text = String(body.text || "").trim();
  if (text.split(/\s+/).length < 8) {
    return NextResponse.json(
      { error: "Paste at least 8 words from a public post." },
      { status: 400 }
    );
  }
  if (text.length > 8000) {
    return NextResponse.json({ error: "Text is too long." }, { status: 400 });
  }
  try {
    const result = await groqLabel(text);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    if (message === "NO_KEY" || /rate|429|capacity/i.test(message)) {
      return NextResponse.json({
        fallback: true,
        model: "saved_example",
        label: examples.savedLabel,
        note: "Groq is unavailable. Showing a saved example, not a live label of your text.",
      });
    }
    return NextResponse.json(
      {
        fallback: true,
        model: "saved_example",
        label: examples.savedLabel,
        note: "Live labelling failed. Showing a saved example.",
      },
      { status: 200 }
    );
  }
}
