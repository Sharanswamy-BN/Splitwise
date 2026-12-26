import type { CorpusItem } from "./aggregate";

export type GoldenItem = {
  id: string;
  human: {
    relevant: boolean;
    barrier: string;
    time_to_settle: string;
  };
};

export function scoreGolden(corpus: CorpusItem[], golden: GoldenItem[]) {
  const byId = new Map(corpus.map((i) => [i.id, i]));
  const rows = golden.map((g) => {
    const eng = byId.get(g.id);
    const engine = eng
      ? {
          relevant: eng.label.relevant,
          barrier: eng.label.barrier,
          time_to_settle: eng.label.time_to_settle,
        }
      : null;
    return {
      id: g.id,
      text: eng?.text.slice(0, 180) || "(not in corpus)",
      human: g.human,
      engine,
      agreeRelevant: engine ? engine.relevant === g.human.relevant : false,
      agreeBarrier: engine ? engine.barrier === g.human.barrier : false,
    };
  });
  const n = rows.length;
  const rel = rows.filter((r) => r.agreeRelevant).length;
  const bar = rows.filter((r) => r.agreeBarrier).length;
  return {
    n,
    relevantPct: Math.round((rel / n) * 100),
    barrierPct: Math.round((bar / n) * 100),
    rows,
  };
}
