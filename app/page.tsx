import corpusFile from "@/data/corpus.json";
import relevantFile from "@/data/relevant.json";
import goldenFile from "@/data/golden.json";
import { aggregate, type CorpusItem } from "@/lib/aggregate";
import { scoreGolden, type GoldenItem } from "@/lib/golden";
import { LivePanel } from "./components/LivePanel";
import { Browse } from "./components/Browse";

const corpus = corpusFile as {
  uniqueCount: number;
  collectedCount: number;
  relevantCount: number;
  methods: string;
  coder: string;
  liveCoder: string;
  items: CorpusItem[];
};
const relevant = relevantFile as CorpusItem[];
const stats = aggregate(corpus.items);
const golden = scoreGolden(corpus.items, goldenFile.items as GoldenItem[]);

function pct(n: number, d: number) {
  if (!d) return "0%";
  return `${Math.round((n / d) * 100)}%`;
}

function Journey({
  title,
  data,
}: {
  title: string;
  data: Record<string, number>;
}) {
  const total = Object.values(data).reduce((a, b) => a + b, 0);
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  return (
    <div className="card">
      <h3>{title}</h3>
      {rows.map(([k, v]) => (
        <div key={k} style={{ marginBottom: 8 }}>
          <div className="small">
            {k} · {v} ({pct(v, total)})
          </div>
          <div className="bar">
            <span style={{ width: pct(v, total) }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Page() {
  const ranked = stats.opportunities.filter((o) => o.total > 0);
  return (
    <main className="wrap">
      <p className="kicker">Splitwise · Discovery engine · Part 1</p>
      <h1>Why do shared expenses stay open past 7 days?</h1>
      <p className="lede">
        Goal metric: the share of shared expenses that are{" "}
        <strong>fully settled within 7 days of being added</strong>. This
        engine is built for <strong>India</strong>. It reads public Play Store
        (India) reviews, India App Store reviews, and YouTube comments on Indian
        split-expense / UPI / flatmate / trip videos, then labels them with a
        codebook. Opportunity ranking uses India-tagged stories first.
      </p>
      <p className="metric">
        Started = expense added. Only the add → day-7 window counts. Paywall
        “couldn’t add” is outside the metric.
      </p>

      <h2>Try it</h2>
      <LivePanel />

      <h2>Sources and volume</h2>
      <p className="small">{corpus.methods}</p>
      <div className="grid grid-4">
        <div className="card">
          <div className="small">Collected</div>
          <div className="num">{corpus.collectedCount}</div>
        </div>
        <div className="card">
          <div className="small">Unique after dedupe</div>
          <div className="num">{stats.unique}</div>
        </div>
        <div className="card">
          <div className="small">Relevant settle stories</div>
          <div className="num">{stats.relevant}</div>
        </div>
        <div className="card">
          <div className="small">India-tagged relevant (ranking set)</div>
          <div className="num">{stats.india}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Source</th>
            <th>Unique</th>
            <th>Relevant</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(stats.bySource).map(([k, v]) => (
            <tr key={k}>
              <td>{k}</td>
              <td>{v.collected}</td>
              <td>{v.relevant}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="notice" style={{ marginTop: 16 }}>
        Ranking uses India-tagged items ({stats.india} of {stats.relevant}{" "}
        relevant). Play Store = India locale public reviews. YouTube = public
        comments on India / UPI / flatmate / trip videos. Some public Reddit
        archive comments (including r/personalfinanceindia) are included;
        reddit.com JSON itself returned 403. Quiet success vs complaints:{" "}
        {stats.quiet} / {stats.complaint}.
      </p>

      <h2>The settle journey</h2>
      <p className="small">
        Counts are India-focused relevant items. “unknown” / “not stated” is shown separately
        — that is not the same as “no”.
      </p>
      <div className="grid grid-2">
        <Journey title="Group type" data={stats.journey.group_type} />
        <Journey title="Time to settle" data={stats.journey.time_to_settle} />
        <Journey title="Who is speaking" data={stats.journey.speaker_role} />
        <Journey title="Valence (bias check)" data={stats.journey.valence} />
      </div>

      <h2>Opportunities ranked</h2>
      <p className="lede">
        Score = 40% frequency + 35% late/open share + 25% addressability under
        the brief (no debtor auto-nudges, no rewards, no changing UPI).
      </p>
      {ranked.map((o) => (
        <div className="card" key={o.barrier} style={{ marginBottom: 12 }}>
          <span className={`tag ${o.addressability}`}>{o.addressability}</span>
          <span className="tag low">score {o.score}</span>
          <h3 style={{ marginTop: 8 }}>{o.title}</h3>
          <p className="small">
            {o.total} relevant posts · {pct(o.relevantShare * 1000, 1000)} of
            relevant · {o.openOrLate} late/open · {o.india} India-tagged
          </p>
          <p>{o.why}</p>
          {o.quotes.map((q) => (
            <p className="quote" key={q.id}>
              “{q.text.slice(0, 180)}…” — {q.source}
            </p>
          ))}
        </div>
      ))}

      <h2>What the engine tells us (hypotheses)</h2>
      <div className="card">
        <ol>
          <li>
            Many “happy” trip users describe Splitwise as a <strong>ledger until the end</strong>.
            That is a success for them and a miss for a 7-day metric.
          </li>
          <li>
            A smaller, sharper set say <strong>asking a friend is awkward</strong> even when
            the balance is on screen. Auto-reminders to debtors are requested —
            and <strong>not allowed</strong> as the later MVP.
          </li>
          <li>
            Loudest public theme is the <strong>daily add limit / paywall</strong>, which
            mostly sits <em>outside</em> the metric (expense never added).
          </li>
          <li>
            Settlement often happens on <strong>UPI / Venmo / WhatsApp</strong>, then the
            ledger stays red. Recording, not rails, is the addressable slice.
          </li>
        </ol>
        <p className="small">
          Batch coder: {corpus.coder}. Live: {corpus.liveCoder}. Findings are
          for interviews, not launch decisions.
        </p>
      </div>

      <h2>Golden set</h2>
      <p>
        20 posts labelled by hand. Engine agreed on relevant{" "}
        <strong>{golden.relevantPct}%</strong> and on primary barrier{" "}
        <strong>{golden.barrierPct}%</strong>.
      </p>
      <ul>
        {goldenFile.corrections.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <table>
        <thead>
          <tr>
            <th>Human relevant</th>
            <th>Engine</th>
            <th>Human barrier</th>
            <th>Engine barrier</th>
          </tr>
        </thead>
        <tbody>
          {golden.rows.map((r) => (
            <tr key={r.id}>
              <td>{String(r.human.relevant)}</td>
              <td style={{ color: r.agreeRelevant ? undefined : "#9f2d4a" }}>
                {String(r.engine?.relevant)}
              </td>
              <td>{r.human.barrier}</td>
              <td style={{ color: r.agreeBarrier ? undefined : "#9f2d4a" }}>
                {r.engine?.barrier}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Browse coded posts</h2>
      <Browse items={relevant} />

      <h2>How it works</h2>
      <div className="grid grid-4">
        <div className="card">
          <h3>1 · Collect</h3>
          <p className="small">
            India Play Store, India App Store RSS, YouTube comments, HN.
          </p>
        </div>
        <div className="card">
          <h3>2 · Filter</h3>
          <p className="small">Dedupe, drop &lt;8 words, keep first-person settle stories.</p>
        </div>
        <div className="card">
          <h3>3 · Code</h3>
          <p className="small">Codebook: role, group, timing, barrier, valence.</p>
        </div>
        <div className="card">
          <h3>4 · Rank</h3>
          <p className="small">Frequency × 7-day relevance × allowed addressability.</p>
        </div>
      </div>

      <footer>
        Not a payment product. Does not message anyone, store UPI IDs, or scrape
        the Splitwise app. Mentors: paste a public review into Label this post.
      </footer>
    </main>
  );
}
