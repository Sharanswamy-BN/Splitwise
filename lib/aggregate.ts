import { BARRIER_META, type Barrier, type CodebookLabel } from "./codebook";

export type CorpusItem = {
  id: string;
  source: string;
  sourceDetail?: string;
  country?: string | null;
  url: string;
  date?: string | null;
  rating?: number | null;
  title?: string | null;
  text: string;
  label: CodebookLabel;
};

export type Opportunity = {
  barrier: Barrier;
  title: string;
  addressability: "high" | "medium" | "low" | "blocked";
  why: string;
  total: number;
  relevantShare: number;
  openOrLate: number;
  quietSuccess: number;
  india: number;
  score: number;
  quotes: { id: string; text: string; source: string }[];
};

export function aggregate(items: CorpusItem[]) {
  const unique = items.length;
  const relevantItems = items.filter((i) => i.label.relevant);
  const relevant = relevantItems.length;
  const indiaItems = relevantItems.filter(
    (i) => i.label.india_signal || i.country === "in"
  );
  const india = indiaItems.length;
  const rankedItems = indiaItems.length >= 20 ? indiaItems : relevantItems;
  const rankedN = rankedItems.length;
  const complaint = relevantItems.filter((i) => i.label.valence === "complaint").length;
  const quiet = relevantItems.filter((i) => i.label.valence === "quiet_success").length;

  const bySource: Record<string, { collected: number; relevant: number }> = {};
  for (const i of items) {
    const s = i.source;
    if (!bySource[s]) bySource[s] = { collected: 0, relevant: 0 };
    bySource[s].collected++;
    if (i.label.relevant) bySource[s].relevant++;
  }

  const journey = {
    group_type: countMap(rankedItems, (i) => i.label.group_type),
    speaker_role: countMap(rankedItems, (i) => i.label.speaker_role),
    time_to_settle: countMap(rankedItems, (i) => i.label.time_to_settle),
    channel: countMap(rankedItems, (i) => i.label.channel),
    valence: countMap(rankedItems, (i) => i.label.valence),
  };

  const opportunities: Opportunity[] = (
    Object.keys(BARRIER_META) as Barrier[]
  ).map((barrier) => {
    const rows = rankedItems.filter((i) => i.label.barrier === barrier);
    const openOrLate = rows.filter((i) =>
      ["after_7d", "still_open"].includes(i.label.time_to_settle)
    ).length;
    const quietSuccess = rows.filter((i) => i.label.valence === "quiet_success").length;
    const indiaN = rows.filter((i) => i.label.india_signal).length;
    const meta = BARRIER_META[barrier];
    const addrW =
      meta.addressability === "high"
        ? 1
        : meta.addressability === "medium"
          ? 0.6
          : meta.addressability === "low"
            ? 0.25
            : 0;
    const freq = rankedN ? rows.length / rankedN : 0;
    const metricRel = rows.length ? openOrLate / rows.length : 0;
    const score = 0.4 * freq + 0.35 * metricRel + 0.25 * addrW;
    const quotes = rows
      .filter((i) => i.text.length > 40)
      .sort((a, b) => Number(b.label.india_signal) - Number(a.label.india_signal))
      .slice(0, 3)
      .map((i) => ({
        id: i.id,
        text: i.text.slice(0, 220),
        source: i.source,
      }));
    return {
      barrier,
      title: meta.title,
      addressability: meta.addressability,
      why: meta.why,
      total: rows.length,
      relevantShare: rankedN ? rows.length / rankedN : 0,
      openOrLate,
      quietSuccess,
      india: indiaN,
      score: Number(score.toFixed(3)),
      quotes,
    };
  });

  opportunities.sort((a, b) => b.score - a.score);

  return {
    unique,
    relevant,
    india,
    rankedN,
    complaint,
    quiet,
    bySource,
    journey,
    opportunities,
  };
}

function countMap<T>(rows: T[], fn: (r: T) => string) {
  const m: Record<string, number> = {};
  for (const r of rows) {
    const k = fn(r);
    m[k] = (m[k] || 0) + 1;
  }
  return m;
}
