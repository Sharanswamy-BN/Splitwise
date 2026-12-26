/**
 * Hobby/learning collect of public Play Store reviews (India) and
 * public YouTube comments on India split-expense videos.
 * Merges into data/raw.json. Polite delays. No login. No Splitwise app scrape.
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Innertube } from "youtubei.js";

const require = createRequire(import.meta.url);
const gplay = require("google-play-scraper").default;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const APP_ID = "com.Splitwise.SplitwiseMobile";
const PLAY_URL = `https://play.google.com/store/apps/details?id=${APP_ID}&gl=IN`;

function hashText(text) {
  const t = text.toLowerCase().replace(/\s+/g, " ").trim();
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return String(h);
}

function push(items, row) {
  const text = (row.text || "").replace(/\s+/g, " ").trim();
  if (text.split(/\s+/).length < 8) return;
  items.push({
    id: `${row.source}:${row.externalId}`,
    ...row,
    text,
    textHash: hashText(text),
  });
}

const raw = JSON.parse(readFileSync(join(ROOT, "data", "raw.json"), "utf8"));
const added = [];
const errors = [];

async function collectPlay() {
  const configs = [
    { lang: "en", country: "in", max: 600 },
    { lang: "hi", country: "in", max: 250 },
  ];
  for (const cfg of configs) {
    let token;
    let got = 0;
    while (got < cfg.max) {
      try {
        const batch = await gplay.reviews({
          appId: APP_ID,
          lang: cfg.lang,
          country: cfg.country,
          sort: gplay.sort.NEWEST,
          num: 150,
          paginate: true,
          nextPaginationToken: token,
        });
        const list = batch.data || [];
        if (!list.length) break;
        for (const r of list) {
          const body = [r.title, r.text].filter(Boolean).join(". ");
          push(added, {
            source: "play_store",
            sourceDetail: `play_${cfg.country}_${cfg.lang}`,
            country: "in",
            externalId: String(r.id),
            url: PLAY_URL,
            date: r.date ? new Date(r.date).toISOString() : null,
            rating: r.score ?? null,
            title: r.title || null,
            text: body,
          });
          got++;
        }
        token = batch.nextPaginationToken;
        console.log(`play ${cfg.lang} +${list.length} (running ${got})`);
        if (!token) break;
      } catch (err) {
        errors.push(String(err.message || err));
        console.log(`play fail ${cfg.lang}: ${err.message}`);
        break;
      }
      await sleep(1500);
    }
  }
}

async function collectYoutube() {
  const queries = [
    "splitwise app india",
    "splitwise UPI",
    "how to split bills with friends India",
    "flatmate expenses UPI",
    "roommate rent split India",
    "trip expenses split friends India",
    "PhonePe splitwise",
    "settle expenses after trip India",
  ];
  const yt = await Innertube.create();
  const seenVids = new Set();
  let videos = 0;
  for (const q of queries) {
    try {
      const res = await yt.search(q, { type: "video" });
      const results = (res.results || []).filter((v) => v?.id && v?.title);
      for (const v of results.slice(0, 4)) {
        const id = v.id;
        if (seenVids.has(id)) continue;
        seenVids.add(id);
        videos++;
        if (videos > 24) break;
        try {
          const thread = await yt.getComments(id);
          let comments = thread?.contents || [];
          let page = 0;
          while (comments.length && page < 5) {
            for (const c of comments) {
              const text =
                c?.comment?.content?.text ||
                c?.content?.text ||
                (typeof c?.content === "string" ? c.content : "");
              const cid =
                c?.comment?.comment_id ||
                c?.id ||
                c?.comment_id ||
                `${id}_${hashText(String(text))}`;
              if (!text) continue;
              push(added, {
                source: "youtube",
                sourceDetail: `yt_${q}`,
                country: "in",
                externalId: String(cid),
                url: `https://www.youtube.com/watch?v=${id}`,
                date: null,
                rating: null,
                title: typeof v.title === "string" ? v.title : v.title?.text || q,
                text: String(text),
              });
            }
            page++;
            if (thread.has_continuation) {
              const next = await thread.getContinuation();
              comments = next?.contents || [];
            } else break;
            await sleep(800);
          }
          console.log(`yt ${id} comments pulled`);
        } catch (err) {
          errors.push(`yt comments ${id}: ${err.message}`);
          console.log(`yt comments fail ${id}: ${err.message}`);
        }
        await sleep(900);
      }
    } catch (err) {
      errors.push(`yt search ${q}: ${err.message}`);
      console.log(`yt search fail ${q}: ${err.message}`);
    }
    await sleep(1200);
  }
}

await collectPlay();
await collectYoutube();

raw.items.push(...added);
const seen = new Set();
const unique = [];
for (const row of raw.items) {
  const h = row.textHash || hashText(row.text || "");
  if (seen.has(h)) continue;
  seen.add(h);
  unique.push({ ...row, textHash: h });
}
raw.items = unique;
raw.uniqueCount = unique.length;
raw.collectedCount = unique.length;
raw.errors = [...(raw.errors || []), ...errors];
raw.methods =
  "Apple official RSS; HN Algolia; Google Play public reviews (India locale, hobby/learning); public YouTube comments on India split-expense videos. No login. No Splitwise app scrape.";
raw.collectedAt = new Date().toISOString();
writeFileSync(join(ROOT, "data", "raw.json"), JSON.stringify(raw, null, 2));
console.log(`added this pass ${added.length}; unique now ${unique.length}; errors ${errors.length}`);
