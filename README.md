# Splitwise Settlement Discovery Engine

Public discovery engine for the Splitwise 7-day settlement metric. Part 1 only.

## Stack

GitHub + Vercel + Groq. No database. No logged-in scrape of the Splitwise app.

## Run locally

```bash
npm install
copy .env.example .env.local
# set GROQ_API_KEY
npm run dev
```

## Recollect / recode (optional)

```bash
npm run collect
npm run collect:india
npm run code
```

`collect` = Apple RSS + HN. `collect:india` = India Play Store reviews + YouTube comments.

## Deploy

1. Push this repo to GitHub  
2. Import on Vercel  
3. Environment variable: `GROQ_API_KEY`  
4. Optional: `GROQ_MODEL=openai/gpt-oss-120b`

If Groq is missing, the UI shows a saved example instead of inventing a live label.
