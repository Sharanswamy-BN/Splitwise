"use client";

import { useMemo, useState } from "react";
import examples from "@/data/examples.json";

type Label = Record<string, unknown>;

export function LivePanel() {
  const samples = examples.samplePosts;
  const [text, setText] = useState(samples[0].text);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    label?: Label;
    model?: string;
    fallback?: boolean;
    note?: string;
  } | null>(null);
  const [q, setQ] = useState(
    "Why do shared expenses stay open even when everyone can see the balance?"
  );
  const [ask, setAsk] = useState<Record<string, unknown> | null>(null);
  const [askLoading, setAskLoading] = useState(false);

  const pretty = useMemo(
    () => (result?.label ? JSON.stringify(result.label, null, 2) : ""),
    [result]
  );

  async function labelPost() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/label", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      setResult(await res.json());
    } finally {
      setLoading(false);
    }
  }

  async function askEvidence() {
    setAskLoading(true);
    setAsk(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      setAsk(await res.json());
    } finally {
      setAskLoading(false);
    }
  }

  return (
    <div className="grid grid-2">
      <div className="card">
        <h3>Label a public post</h3>
        <p className="small">
          Same codebook as the corpus. Nothing you paste is stored. English, 8+
          words.
        </p>
        <div className="chips">
          {samples.map((s) => (
            <button
              key={s.id}
              className="chip"
              type="button"
              onClick={() => setText(s.text)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} />
        <p>
          <button type="button" onClick={labelPost} disabled={loading}>
            {loading ? "Labelling…" : "Label this post"}
          </button>
        </p>
        {result?.note && <p className="notice">{result.note}</p>}
        {result?.model && (
          <p className="small">
            Model: {String(result.model)}
            {result.fallback ? " (fallback)" : ""}
          </p>
        )}
        {pretty && <pre className="json">{pretty}</pre>}
      </div>
      <div className="card">
        <h3>Question the evidence</h3>
        <p className="small">
          Answers must cite posts already in the frozen corpus. If Groq is down,
          a saved example is shown.
        </p>
        <textarea value={q} onChange={(e) => setQ(e.target.value)} />
        <p>
          <button type="button" onClick={askEvidence} disabled={askLoading}>
            {askLoading ? "Searching…" : "Ask"}
          </button>
        </p>
        {ask && (
          <>
            {Boolean(ask.note) && <p className="notice">{String(ask.note)}</p>}
            <p>{String(ask.answer || ask.error || "")}</p>
            {Array.isArray(ask.cite_ids) && (
              <p className="small">Cites: {(ask.cite_ids as string[]).join(", ")}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
