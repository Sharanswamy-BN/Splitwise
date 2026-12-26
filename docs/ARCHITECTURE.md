# Architecture — Splitwise Discovery Engine

## Overview

```
Public sources (Apple RSS, India Play Store, YouTube comments, HN Algolia)
        │
        ▼
  scripts/collect.mjs  →  data/raw.json
        │
        ▼
  scripts/code.mjs     →  data/corpus.json  (codebook labels)
        │
        ▼
  Next.js (App Router) on Vercel
        ├── Static pages (funnel, journey, ranking, golden set)
        └── /api/label  →  Groq (live codebook, not stored)
```

No database. The study corpus is frozen JSON in the repo so mentors see the same numbers every time. Groq is used for **live labelling** of a pasted post (and optional ask), with the same system prompt as batch coding.

## Why no Neon

The Groww reference engines treat discovery as a **study**, not a live crawler. Frozen files keep counts reproducible and avoid storing user paste data.

## Runtime

| Layer | Choice | Role |
|---|---|---|
| App | Next.js App Router | UI + API routes |
| Host | Vercel | Public mentor link |
| LLM | Groq `openai/gpt-oss-120b` | Structured JSON labels |
| Fallback model | `openai/gpt-oss-20b` | If 120B is unavailable |
| Offline fallback | Saved example in `data/examples.json` | If no key / rate limit |
| Git | GitHub | Source |

## Data flow

1. **Collect** (local, one-shot): polite GETs, identifiable User-Agent, small page caps, no login cookies.
2. **Filter:** drop empty, under 8 words, duplicates (hash of normalised text).
3. **Code:** codebook JSON per item (`lib/codebook.ts` schema). Batch coder is deterministic rules + optional Groq; UI live path is Groq-only.
4. **Aggregate:** `lib/aggregate.ts` computes funnel, journey, opportunity scores.
5. **Serve:** aggregates imported at build time.

## Live label API

`POST /api/label`

```
{ "text": "..." }
→ { "label": CodebookLabel, "needs_review": boolean, "model": string }
```

- Reject if text < 8 words or > 8k chars.
- `response_format: json_object`.
- `confidence < 0.6` ⇒ `needs_review: true` (shown, not added to corpus).
- No logging of body. No cookies.

`POST /api/ask` (optional): retrieve top corpus snippets by token overlap, Groq answers **only from those snippets**, with ids. If it cannot cite, it must say so.

## Security / compliance

- Server-side `GROQ_API_KEY` only.
- No scraping of Splitwise authenticated pages or the mobile app.
- India Play Store public reviews and public YouTube comments (hobby/learning).
- Reddit/HN/Apple requests only to public endpoints.
- Pasted posts are not persisted.

## File map

```
docs/PRD.md
docs/ARCHITECTURE.md
app/page.tsx                 # engine UI
app/api/label/route.ts
app/api/ask/route.ts
lib/codebook.ts
lib/groq.ts
lib/aggregate.ts
data/raw.json
data/corpus.json
data/golden.json
data/examples.json
scripts/collect.mjs
scripts/code.mjs
```

## Deploy

1. Push to GitHub  
2. Import on Vercel  
3. Set `GROQ_API_KEY`  
4. Optional `GROQ_MODEL=openai/gpt-oss-120b`
