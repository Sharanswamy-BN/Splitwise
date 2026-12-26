/**
 * Public Reddit comments via PullPush archive API (no login).
 * Used because reddit.com JSON returned 403 from this network.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const UA = "SplitwiseDiscoveryEngine/1.0 (student research; public archive API)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function hashText(text) {
  const t = text.toLowerCase().replace(/\s+/g, " ").trim();
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return String(h);
}

const raw = JSON.parse(readFileSync(join(ROOT, "data", "raw.json"), "utf8"));
const queries = [
  "splitwise upi",
  "splitwise india",
  "splitwise flatmate",
  "splitwise roommates settle",
  "splitwise unpaid",
  "splitwise awkward",
  "splitwise trip expenses",
  "splitwise remind",
  "splitwise venmo still owe",
  "splitwise mark as paid",
];

async function search(kind, q) {
  const url = `https://api.pullpush.io/reddit/search/${kind}/?q=${encodeURIComponent(
    q
  )}&size=100`;
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

let added = 0;
for (const q of queries) {
  for (const kind of ["comment", "submission"]) {
    try {
      const data = await search(kind, q);
      const rows = data.data || [];
      for (const d of rows) {
        const text = [d.title, d.selftext, d.body].filter(Boolean).join(". ");
        const clean = (text || "").replace(/\s+/g, " ").trim();
        if (clean.split(/\s+/).length < 8) continue;
        if (!/splitwise|split bills|settle up/i.test(clean)) continue;
        const permalink = d.permalink
          ? `https://www.reddit.com${d.permalink}`
          : `https://www.reddit.com/comments/${d.id || d.link_id || ""}`;
        raw.items.push({
          id: `reddit:${d.id}`,
          source: "reddit",
          sourceDetail: `pullpush_${d.subreddit || kind}`,
          country: null,
          externalId: String(d.id),
          url: permalink,
          date: d.created_utc
            ? new Date(d.created_utc * 1000).toISOString()
            : null,
          rating: null,
          title: d.title || null,
          text: clean,
          textHash: hashText(clean),
        });
        added++;
      }
      console.log(`${kind} ${q}: ${rows.length}`);
    } catch (err) {
      raw.errors.push(String(err.message || err));
      console.log(`fail ${kind} ${q}: ${err.message}`);
    }
    await sleep(800);
  }
}

const seen = new Set();
const unique = [];
for (const row of raw.items) {
  const h = row.textHash || hashText(row.text);
  if (seen.has(h)) continue;
  seen.add(h);
  unique.push({ ...row, textHash: h });
}

raw.items = unique;
raw.uniqueCount = unique.length;
raw.collectedCount = (raw.collectedCount || 0) + added;
raw.methods =
  "Apple official RSS; HN Algolia; PullPush public Reddit archive (reddit.com JSON returned 403). No login, no app scrape, no Play Store scraper.";
raw.collectedAt = new Date().toISOString();
writeFileSync(join(ROOT, "data", "raw.json"), JSON.stringify(raw, null, 2));
console.log(`now unique ${unique.length} (this pass added rows ${added})`);
