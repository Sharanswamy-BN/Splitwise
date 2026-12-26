"use client";

import { useMemo, useState } from "react";
import type { CorpusItem } from "@/lib/aggregate";

function decode(s: string) {
  return s
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

export function Browse({ items }: { items: CorpusItem[] }) {
  const [barrier, setBarrier] = useState("all");
  const [group, setGroup] = useState("all");
  const [valence, setValence] = useState("all");
  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (barrier !== "all" && i.label.barrier !== barrier) return false;
      if (group !== "all" && i.label.group_type !== group) return false;
      if (valence !== "all" && i.label.valence !== valence) return false;
      return true;
    });
  }, [items, barrier, group, valence]);

  return (
    <div>
      <div className="grid grid-4" style={{ marginBottom: 12 }}>
        <select value={barrier} onChange={(e) => setBarrier(e.target.value)}>
          <option value="all">All barriers</option>
          {[...new Set(items.map((i) => i.label.barrier))].map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="all">All groups</option>
          {[...new Set(items.map((i) => i.label.group_type))].map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select value={valence} onChange={(e) => setValence(e.target.value)}>
          <option value="all">All valence</option>
          {[...new Set(items.map((i) => i.label.valence))].map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </div>
      <p className="small">{filtered.length} posts</p>
      {filtered.slice(0, 40).map((i) => (
        <div className="card" key={i.id} style={{ marginBottom: 8 }}>
          <span className="tag medium">{i.label.barrier}</span>
          <span className="tag low">{i.source}</span>
          <span className="tag low">{i.label.group_type}</span>
          <p style={{ margin: "8px 0 0" }}>{decode(i.text)}</p>
        </div>
      ))}
    </div>
  );
}
