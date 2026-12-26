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
  appName?: string;
  label: CodebookLabel;
};

export type Opportunity = {
  barrier: Barrier;
  title: string;
  category: string;
  addressability: "high" | "medium" | "low" | "blocked";
  why: string;
  total: number;
  inWindow: number;
  openOrLate: number;
  unknownTiming: number;
  india: number;
  sources: number;
  score: number;
  quotes: { id: string; text: string; source: string }[];
};

const CATEGORY: Record<Barrier, string> = {
  awkward_to_ask: "Social friction",
  wait_for_others: "Group dynamics",
  unclear_balance: "Trust / numbers",
  record_after_upi: "Ledger vs real payment",
  add_later: "Capture delay",
  small_amount: "Legitimate choice",
  settle_at_end: "Trip/month habit",
  paywall_limits: "Activation (outside metric)",
  payment_rails: "Payment rails (blocked)",
  other: "To judge",
};

export function aggregate(items: CorpusItem[]) {
  const unique = items.length;
  const relevantItems = items.filter((i) => i.label.relevant);
  const relevant = relevantItems.length;
  const indiaItems = relevantItems.filter(
    (i) => i.label.india_signal || i.country === "in"
  );
  const india = indiaItems.length;
  const complaint = relevantItems.filter((i) => i.label.valence === "complaint").length;
  const quiet = relevantItems.filter((i) => i.label.valence === "quiet_success").length;

  const bySource: Record<
    string,
    { collected: number; relevant: number; india: number }
  > = {};
  for (const i of items) {
    const s = i.source;
    if (!bySource[s]) bySource[s] = { collected: 0, relevant: 0, india: 0 };
    bySource[s].collected++;
    if (i.label.relevant) {
      bySource[s].relevant++;
      if (i.label.india_signal || i.country === "in") bySource[s].india++;
    }
  }

  const stages = {
    whyAdd: countMap(relevantItems, (i) => i.label.group_type),
    channel: countMap(relevantItems, (i) => i.label.channel),
    time: countMap(relevantItems, (i) => i.label.time_to_settle),
    valence: countMap(relevantItems, (i) => i.label.valence),
  };

  const opportunities: Opportunity[] = (Object.keys(BARRIER_META) as Barrier[]).map(
    (barrier) => {
      const rows = relevantItems.filter((i) => i.label.barrier === barrier);
      const inWindow = rows.filter((i) =>
        ["within_7d", "after_7d", "still_open"].includes(i.label.time_to_settle)
      ).length;
      const openOrLate = rows.filter((i) =>
        ["after_7d", "still_open"].includes(i.label.time_to_settle)
      ).length;
      const unknownTiming = rows.filter(
        (i) => i.label.time_to_settle === "unknown_timing"
      ).length;
      const indiaN = rows.filter(
        (i) => i.label.india_signal || i.country === "in"
      ).length;
      const sourceSet = new Set(rows.map((r) => r.source));
      const meta = BARRIER_META[barrier];
      const addrW =
        meta.addressability === "high"
          ? 1
          : meta.addressability === "medium"
            ? 0.6
            : meta.addressability === "low"
              ? 0.25
              : 0;
      const freq = relevant ? rows.length / relevant : 0;
      const metricRel = rows.length ? openOrLate / rows.length : 0;
      const sourceSpread = sourceSet.size / 5;
      const score =
        0.35 * freq + 0.3 * metricRel + 0.2 * addrW + 0.15 * sourceSpread;
      const quotes = rows
        .filter((i) => i.text.length > 40)
        .sort(
          (a, b) =>
            Number(b.label.india_signal) - Number(a.label.india_signal)
        )
        .slice(0, 2)
        .map((i) => ({
          id: i.id,
          text: i.text.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').slice(0, 200),
          source: i.source,
        }));
      return {
        barrier,
        title: meta.title,
        category: CATEGORY[barrier],
        addressability: meta.addressability,
        why: meta.why,
        total: rows.length,
        inWindow,
        openOrLate,
        unknownTiming,
        india: indiaN,
        sources: sourceSet.size,
        score: Number(score.toFixed(3)),
        quotes,
      };
    }
  );

  opportunities.sort((a, b) => {
    if (b.sources !== a.sources) return b.sources - a.sources;
    return b.total - a.total;
  });

  const lead = [...opportunities]
    .filter(
      (o) =>
        o.barrier !== "other" &&
        o.barrier !== "paywall_limits" &&
        o.barrier !== "payment_rails"
    )
    .sort((a, b) => b.score - a.score)[0];

  return {
    unique,
    relevant,
    india,
    complaint,
    quiet,
    bySource,
    stages,
    opportunities,
    lead,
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
