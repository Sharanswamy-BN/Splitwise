/**
 * Collect only from public, documented endpoints.
 * - Apple App Store customer-review RSS (official)
 * - Reddit public JSON (no login)
 * - Hacker News Algolia API (official)
 * Polite delays. Identifiable User-Agent. No app scrape. No Play Store scraper.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const UA =
  "SplitwiseDiscoveryEngine/1.0 (student research; public RSS/JSON only; no login)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`${res.status} ${url}`);
  }
  return res.json();
}

function hashText(text) {
  const t = text.toLowerCase().replace(/\s+/g, " ").trim();
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return String(h);
}

const items = [];
const errors = [];

function pushItem(row) {
  const text = (row.text || "").replace(/\s+/g, " ").trim();
  if (text.split(/\s+/).length < 8) return;
  items.push({
    id: `${row.source}:${row.externalId}`,
    ...row,
    text,
    textHash: hashText(text),
  });
}

async function collectApple() {
  const countries = ["in", "us", "gb", "sg", "ae", "au", "ca"];
  const appId = "458023433";
  for (const cc of countries) {
    for (let page = 1; page <= 10; page++) {
      const url = `https://itunes.apple.com/${cc}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`;
      try {
        const data = await getJson(url);
        const entries = data?.feed?.entry;
        const list = Array.isArray(entries) ? entries : entries ? [entries] : [];
        for (const e of list) {
          if (!e?.content?.label || !e?.id?.label) continue;
          const title = e.title?.label || "";
          const body = e.content.label;
          pushItem({
            source: "app_store",
            sourceDetail: `apple_rss_${cc}_p${page}`,
            country: cc,
            externalId: String(e.id.label),
            url: `https://apps.apple.com/${cc}/app/splitwise/id${appId}`,
            date: e.updated?.label || null,
            rating: e["im:rating"]?.label
              ? Number(e["im:rating"].label)
              : null,
            title,
            text: `${title}. ${body}`,
          });
        }
        console.log(`apple ${cc} p${page}: ok`);
      } catch (err) {
        errors.push(String(err.message || err));
        console.log(`apple ${cc} p${page}: ${err.message}`);
      }
      await sleep(400);
    }
  }
}

async function collectReddit() {
  const urls = [
    "https://www.reddit.com/r/splitwise/new.json?limit=100",
    "https://www.reddit.com/r/splitwise/comments.json?limit=100",
    "https://www.reddit.com/r/splitwise/top.json?t=year&limit=100",
    "https://www.reddit.com/search.json?q=splitwise%20settle%20upi&restrict_sr=off&sort=new&limit=100",
    "https://www.reddit.com/search.json?q=splitwise%20roommates%20india&restrict_sr=off&sort=new&limit=100",
    "https://www.reddit.com/search.json?q=splitwise%20%22settle%20up%22%20trip&restrict_sr=off&sort=new&limit=100",
    "https://www.reddit.com/r/india/search.json?q=splitwise&restrict_sr=on&sort=new&limit=100",
    "https://www.reddit.com/r/bangalore/search.json?q=splitwise&restrict_sr=on&sort=new&limit=50",
    "https://www.reddit.com/r/mumbai/search.json?q=splitwise&restrict_sr=on&sort=new&limit=50",
    "https://www.reddit.com/r/AskIndia/search.json?q=splitwise%20OR%20%22split%20bills%22&restrict_sr=on&sort=new&limit=50",
  ];

  for (const url of urls) {
    try {
      const data = await getJson(url);
      const children = data?.data?.children || [];
      for (const child of children) {
        const d = child.data || {};
        const text = [d.title, d.selftext, d.body].filter(Boolean).join(". ");
        if (!text) continue;
        const permalink = d.permalink
          ? `https://www.reddit.com${d.permalink}`
          : url;
        pushItem({
          source: "reddit",
          sourceDetail: d.subreddit || "reddit",
          country: null,
          externalId: String(d.id),
          url: permalink,
          date: d.created_utc
            ? new Date(d.created_utc * 1000).toISOString()
            : null,
          rating: null,
          title: d.title || null,
          text,
        });
      }
      console.log(`reddit ${url}: ${children.length}`);
    } catch (err) {
      errors.push(String(err.message || err));
      console.log(`reddit fail: ${err.message}`);
    }
    await sleep(1500);
  }
}

async function collectHn() {
  const queries = [
    "splitwise settle",
    "splitwise roommates",
    "splitwise venmo",
    "splitwise trip expenses",
  ];
  for (const q of queries) {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
      q
    )}&hitsPerPage=50`;
    try {
      const data = await getJson(url);
      for (const hit of data.hits || []) {
        const text = hit.comment_text || hit.story_text || hit.title || "";
        if (!text) continue;
        pushItem({
          source: "hackernews",
          sourceDetail: "algolia",
          country: null,
          externalId: String(hit.objectID),
          url: hit.story_url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
          date: hit.created_at || null,
          rating: null,
          title: hit.story_title || hit.title || null,
          text: text.replace(/<[^>]+>/g, " "),
        });
      }
      console.log(`hn ${q}: ${(data.hits || []).length}`);
    } catch (err) {
      errors.push(String(err.message || err));
      console.log(`hn fail: ${err.message}`);
    }
    await sleep(300);
  }
}

const collected = [];
await collectApple();
await collectReddit();
await collectHn();

const seen = new Set();
const unique = [];
for (const row of items) {
  if (seen.has(row.textHash)) continue;
  seen.add(row.textHash);
  unique.push(row);
}

const out = {
  collectedAt: new Date().toISOString(),
  userAgent: UA,
  methods:
    "Apple official RSS; Reddit public JSON; HN Algolia. No login, no app scrape, no Play Store scraper.",
  errors,
  collectedCount: items.length,
  uniqueCount: unique.length,
  items: unique,
};

mkdirSync(join(ROOT, "data"), { recursive: true });
writeFileSync(join(ROOT, "data", "raw.json"), JSON.stringify(out, null, 2));
console.log(`wrote ${unique.length} unique of ${items.length} collected`);
console.log(`errors: ${errors.length}`);
