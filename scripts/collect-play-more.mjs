/**
 * More India Play Store public reviews: Splitwise + comparison apps.
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const gplay = require("google-play-scraper").default;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function hashText(text) {
  const t = text.toLowerCase().replace(/\s+/g, " ").trim();
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return String(h);
}

const APPS = [
  { id: "com.Splitwise.SplitwiseMobile", name: "splitwise", max: 500 },
  { id: "com.triCount.android", name: "tricount", max: 350 },
  { id: "cz.destil.settleup", name: "settleup", max: 350 },
  { id: "com.splid.app", name: "splid", max: 250 },
];

const raw = JSON.parse(readFileSync(join(ROOT, "data", "raw.json"), "utf8"));
const added = [];
const errors = [];

function push(app, r, lang, sortName) {
  const text = [r.title, r.text].filter(Boolean).join(". ").replace(/\s+/g, " ").trim();
  if (text.split(/\s+/).length < 8) return;
  added.push({
    id: `play_store:${r.id}`,
    source: "play_store",
    sourceDetail: `play_in_${app.name}_${lang}_${sortName}`,
    country: "in",
    externalId: String(r.id),
    url: `https://play.google.com/store/apps/details?id=${app.id}&gl=IN`,
    date: r.date ? new Date(r.date).toISOString() : null,
    rating: r.score ?? null,
    title: r.title || null,
    text,
    textHash: hashText(text),
    appName: app.name,
  });
}

for (const app of APPS) {
  for (const sortName of ["NEWEST", "HELPFULNESS"]) {
    let token;
    let got = 0;
    while (got < app.max) {
      try {
        const batch = await gplay.reviews({
          appId: app.id,
          lang: "en",
          country: "in",
          sort: gplay.sort[sortName],
          num: 150,
          paginate: true,
          nextPaginationToken: token,
        });
        const list = batch.data || [];
        if (!list.length) break;
        for (const r of list) {
          push(app, r, "en", sortName);
          got++;
        }
        token = batch.nextPaginationToken;
        console.log(`${app.name} ${sortName} +${list.length} (got ${got})`);
        if (!token) break;
      } catch (err) {
        errors.push(`${app.name} ${sortName}: ${err.message}`);
        console.log(`fail ${app.name} ${sortName}: ${err.message}`);
        break;
      }
      await sleep(1200);
    }
  }
}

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
  "Apple RSS; HN Algolia; India Play Store public reviews (Splitwise + Tricount + Settle Up + Splid); public YouTube comments on India split-expense videos; some public Reddit archive. No login. No Splitwise app scrape.";
raw.collectedAt = new Date().toISOString();
writeFileSync(join(ROOT, "data", "raw.json"), JSON.stringify(raw, null, 2));
console.log(`added ${added.length}; unique ${unique.length}; errors ${errors.length}`);
