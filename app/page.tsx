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
const lead = stats.lead;

function pct(n: number, d: number) {
  if (!d) return "0%";
  return `${Math.round((n / d) * 100)}%`;
}

function Bars({
  data,
  hide,
}: {
  data: Record<string, number>;
  hide?: string[];
}) {
  const rows = Object.entries(data)
    .filter(([k]) => !hide?.includes(k))
    .sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((a, [, v]) => a + v, 0);
  return (
    <div>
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
  const tableRows = stats.opportunities.filter((o) => o.barrier !== "other");
  const other = stats.opportunities.find((o) => o.barrier === "other");
  const t = stats.stages.time;
  const unknownT = t.unknown_timing || 0;
  const outside = t.outside_metric || 0;
  const within = t.within_7d || 0;
  const late = (t.after_7d || 0) + (t.still_open || 0);

  return (
    <main className="wrap">
      <p className="kicker">Splitwise · India · Discovery engine</p>
      <h1>Why do shared expenses stay open past 7 days?</h1>
      <p className="lede">
        <strong>Goal metric:</strong> the share of shared expenses that are{" "}
        <strong>fully settled within 7 days of being added</strong>. This engine
        read public conversations (India Play Store, India App Store, YouTube,
        Reddit archive, Hacker News), labelled each item with a codebook, and
        grouped what people said along the <strong>settle journey</strong>.
      </p>

      <div className="rule">
        <strong>What counts as evidence:</strong> first-person (or the author’s
        own group) accounts of sharing or settling expenses.
      </div>
      <div className="rule">
        <strong>Context only:</strong> paywall / daily add limits (the expense
        often never enters the funnel), and in-app pay / withdraw complaints
        (assignment forbids changing UPI or payment rails).
      </div>
      <div className="rule">
        <strong>Shown separately:</strong> “Timing not stated” is not the same
        as “settled in 7 days.” Quiet successes leave little public trace.
      </div>

      <nav className="toc" aria-label="Sections">
        <a href="#try">Try it</a>
        <a href="#how">How it works</a>
        <a href="#sources">Sources</a>
        <a href="#journey">Journey</a>
        <a href="#opportunities">Opportunities</a>
        <a href="#tells">What it tells us</a>
        <a href="#limits">Limits</a>
      </nav>

      <h2 id="try">Try it: label a post</h2>
      <LivePanel />

      <h2 id="how">How it works</h2>
      <div className="grid grid-4 steps">
        <div className="card">
          <h3>Collect</h3>
          <p className="small">
            Public India Play Store (Splitwise + comparison apps), Apple RSS,
            YouTube comments, HN, Reddit archive. No app login.
          </p>
        </div>
        <div className="card">
          <h3>Filter</h3>
          <p className="small">
            Dedupe, drop under 8 words, drop generic praise and off-topic
            refunds/dark mode.
          </p>
        </div>
        <div className="card">
          <h3>Code</h3>
          <p className="small">
            Group type, role, channel, 7-day window, barrier, valence. Live
            labels use the same codebook on Groq.
          </p>
        </div>
        <div className="card">
          <h3>Rank</h3>
          <p className="small">
            Independent sources, then size. Addressable is shown, not a license
            to nudge debtors.
          </p>
        </div>
        <div className="card">
          <h3>Check</h3>
          <p className="small">
            20-item golden set. Confidence below 0.6 goes to human review.
            Findings are interview hypotheses.
          </p>
        </div>
      </div>
      <p className="small">
        Batch: {corpus.coder}. Live: {corpus.liveCoder}.
      </p>

      <h2 id="sources">Sources and volume</h2>
      <p>
        Target product: <strong>Splitwise, India</strong>. In-app feelings come
        from Splitwise store reviews. Tricount / Settle Up reviews are
        comparison (same job: split and square up). YouTube and Reddit show what
        people say <em>outside</em> the app.
      </p>
      <p className="small">{corpus.methods}</p>
      <div className="grid grid-4">
        <div className="card">
          <div className="small">Unique after dedupe</div>
          <div className="num">{stats.unique}</div>
        </div>
        <div className="card">
          <div className="small">Relevant</div>
          <div className="num">{stats.relevant}</div>
        </div>
        <div className="card">
          <div className="small">India-tagged relevant</div>
          <div className="num">{stats.india}</div>
        </div>
        <div className="card">
          <div className="small">Quiet success vs complaints</div>
          <div className="num" style={{ fontSize: 22 }}>
            {stats.quiet} / {stats.complaint}
          </div>
        </div>
      </div>
      <div className="opp-table">
        <table>
          <thead>
            <tr>
              <th>Source</th>
              <th>Unique</th>
              <th>Relevant</th>
              <th>India-tagged relevant</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(stats.bySource).map(([k, v]) => (
              <tr key={k}>
                <td>{k}</td>
                <td>{v.collected}</td>
                <td>{v.relevant}</td>
                <td>{v.india}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">
        <strong>Relevant</strong> = a usable first-person (or own-group) account
        of sharing or settling expenses. Hindi-light / Hinglish kept when it is
        about UPI, hisaab, flatmates or trips.
      </p>

      <h2 id="journey">The settle journey</h2>
      <p className="small">
        Counts are relevant items where the author states the value.{" "}
        <strong>Not stated</strong> is shown separately: the text doesn’t say,
        which is not the same as “no”.
      </p>
      <div className="grid grid-2">
        <div className="card">
          <h3>Stage 1 · Why they add an expense</h3>
          <p className="small">Group type, among relevant items.</p>
          <Bars data={stats.stages.whyAdd} />
        </div>
        <div className="card">
          <h3>Stage 2 · Metric window</h3>
          <p className="small">
            Started = expense added. Only add → day 7 moves the goal.
          </p>
          <p>
            In window (stated): <strong>{within + late}</strong> · of which
            late/open <strong>{late}</strong> · within 7 days{" "}
            <strong>{within}</strong>
          </p>
          <p>
            Timing not stated: <strong>{unknownT}</strong> · outside metric
            (paywall etc.): <strong>{outside}</strong>
          </p>
          <Bars data={stats.stages.time} />
        </div>
        <div className="card">
          <h3>Stage 3 · How they pay in practice</h3>
          <p className="small">
            UPI / GPay / PhonePe sit next to “unknown” because most reviews never
            name the rail.
          </p>
          <Bars data={stats.stages.channel} />
        </div>
        <div className="card">
          <h3>Stage 4 · Complaint vs quiet success</h3>
          <p className="small">
            Public posts over-represent people with something to complain about.
          </p>
          <Bars data={stats.stages.valence} />
        </div>
      </div>

      <h2 id="opportunities">Stage 5 · Opportunities ranked</h2>
      <p>
        Sub-themes of why expenses stay open, get batched to the end of a trip,
        or never enter the 7-day funnel.
      </p>
      <ul>
        <li>
          <strong>Ranked by</strong> how many independent sources they appear
          in, then size.
        </li>
        <li>
          <strong>Addressable</strong> is researcher judgement under the brief:
          no auto-nudges to people who owe, no rewards, no changing UPI. It is
          shown on the row and is not the only ranking input.
        </li>
      </ul>
      <p className="small">
        High = in-app recording or clarity. Medium = social friction without
        messaging debtors. Low = fair user choice or mixed. Blocked = payment
        rails / debtor nudges.
      </p>
      <div className="opp-table">
        <table>
          <thead>
            <tr>
              <th>Opportunity</th>
              <th>Category</th>
              <th>Posts</th>
              <th>India</th>
              <th>Late / open</th>
              <th>Timing unknown</th>
              <th>Sources</th>
              <th>Addressable</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((o) => (
              <tr key={o.barrier}>
                <td>
                  <strong>{o.title}</strong>
                  {lead && o.barrier === lead.barrier ? " · main candidate" : ""}
                </td>
                <td>{o.category}</td>
                <td>{o.total}</td>
                <td>{o.india}</td>
                <td>{o.openOrLate}</td>
                <td>{o.unknownTiming}</td>
                <td>{o.sources}</td>
                <td>
                  <span className={`tag ${o.addressability}`}>
                    {o.addressability}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {other && (
        <p className="small">
          “Other / mixed” ({other.total} posts) is <strong>to judge</strong> — too
          mixed to score as one group. Each needs a human read.
        </p>
      )}

      <h2 id="tells">What the engine tells us</h2>
      <div className="card">
        <h3>1 · Metric window</h3>
        <p>
          <strong>Started</strong> = expense added. Only what happens between
          that add and day 7 moves the goal metric. Paywall “couldn’t add” is
          activation, outside the metric.
        </p>
        <p>
          <strong>Inside the metric:</strong> settled within 7 days (success);
          settled after 7 days or still open (miss).
        </p>
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <h3>2 · What the evidence suggests</h3>
        {lead && (
          <p>
            <strong>Leading opportunity: {lead.title.toLowerCase()}.</strong> Of{" "}
            {stats.relevant} relevant items, this theme shows up across{" "}
            {lead.sources} sources ({lead.total} posts, {lead.india}{" "}
            India-tagged). Timing is often unstated ({lead.unknownTiming}), so
            this is a hypothesis — not proof it is the highest-impact product
            bet.
          </p>
        )}
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <h3>3 · Recommended first intervention</h3>
        <ul>
          <li>
            <strong>What:</strong> help the person who already paid turn “we’ll
            settle at the end” or “I paid on UPI” into a <em>closed ledger in
            seven days</em> — mid-trip mini-settle, mark-as-paid after UPI,
            without messaging people who owe.
          </li>
          <li>
            <strong>Who:</strong> India groups on trips and in flats who already
            use Splitwise (or a clone) as a shared notebook.
          </li>
          <li>
            <strong>Why:</strong> the loudest in-metric pattern is not “UPI is
            hard.” It is that the app did its job of counting, and squaring up
            is delayed by habit and awkwardness.
          </li>
          <li>
            <strong>Validation needed:</strong> interview 5–6 people whose
            balances sometimes sit open and some who settle fast; include more
            than one group type. Do not collect UPI IDs.
          </li>
        </ul>
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <h3>4 · Why not “remind the people who owe”</h3>
        <p>
          Reviewers ask for auto-reminders because asking a friend is awkward.
          That constraint is explicit in the brief. The addressable slice is
          helping the <em>payer</em> record, explain, and close — not pinging
          debtors.
        </p>
        <p className="small">
          Findings are hypotheses for surveys and interviews, not conclusions.
        </p>
      </div>

      {lead?.quotes?.[0] && (
        <p className="quote">“{lead.quotes[0].text}” — {lead.quotes[0].source}</p>
      )}

      <h2 id="limits">Limits</h2>
      <ul>
        <li>
          Public posts over-represent paywall complaints and under-represent
          groups who settle quietly the same night.
        </li>
        <li>
          Most relevant items do <strong>not</strong> state days-to-settle, so
          “late/open” counts are a lower bound.
        </li>
        <li>
          India ranking uses locale + UPI/place language. Global App Store
          volume is comparison, not the product bet.
        </li>
        <li>
          reddit.com JSON returned 403; archive comments are incomplete.
          YouTube comments are short and often “thanks.”
        </li>
        <li>
          Golden set (n=20): relevant agreement {golden.relevantPct}%, primary
          barrier {golden.barrierPct}%. Corrections:{" "}
          {goldenFile.corrections.join(" ")}
        </li>
        <li>
          Live labelling needs Groq. If the key is missing, a saved example is
          shown — never a fake live result.
        </li>
      </ul>

      <h2>Appendix · browse coded posts</h2>
      <p className="small">Optional. Mentors can skip this.</p>
      <Browse items={relevant.slice(0, 400)} />

      <footer>
        Not a payment product. Does not move money, store UPI IDs, or contact
        anyone in a group.
      </footer>
    </main>
  );
}
