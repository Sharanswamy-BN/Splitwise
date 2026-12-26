"use client";

import { useState } from "react";
import examples from "@/data/examples.json";
import type { CodebookLabel } from "@/lib/codebook";

const FIELDS: { key: keyof CodebookLabel; label: string }[] = [
  { key: "relevant", label: "Relevant settle story" },
  { key: "india_signal", label: "India / UPI signal" },
  { key: "group_type", label: "Group type" },
  { key: "speaker_role", label: "Who is speaking" },
  { key: "channel", label: "How they pay" },
  { key: "time_to_settle", label: "Time to settle" },
  { key: "barrier", label: "Primary barrier" },
  { key: "valence", label: "Valence" },
];

export function LivePanel() {
  const samples = examples.samplePosts;
  const [text, setText] = useState(samples[0].text);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    label?: CodebookLabel;
    model?: string;
    fallback?: boolean;
    note?: string;
  } | null>(null);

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

  const label = result?.label;

  return (
    <div className="card">
      <h3>Try it: label a post</h3>
      <p className="small">
        An example is filled in. Click <strong>Label this post</strong>, pick
        another example, or paste any public review about splitting expenses
        (English, 8+ words). Same codebook as the study.{" "}
        <strong>Nothing you paste is stored.</strong>
      </p>
      <div className="chips">
        {samples.map((s) => (
          <button
            key={s.id}
            className={"chip" + (text === s.text ? " on" : "")}
            type="button"
            onClick={() => {
              setText(s.text);
              setResult(null);
            }}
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
        <span className="small" style={{ marginLeft: 10 }}>
          Usually takes 10–15 seconds
        </span>
      </p>
      {result?.note && <p className="notice">{result.note}</p>}
      {label && (
        <div className="label-grid">
          {FIELDS.map((f) => (
            <div key={String(f.key)}>
              <div className="small">{f.label}</div>
              <div>
                <strong>{String(label[f.key] ?? "—")}</strong>
              </div>
            </div>
          ))}
          <div style={{ gridColumn: "1 / -1" }}>
            <div className="small">Rationale</div>
            <p style={{ margin: "4px 0 0" }}>
              {label.rationale || "No extra rationale returned."}
            </p>
            {label.needs_review || (label.confidence ?? 1) < 0.6 ? (
              <p className="notice">Needs human review (confidence below 0.6).</p>
            ) : null}
            <p className="small">
              Model: {result.model}
              {result.fallback ? " · saved example" : ""}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
