# PRD — Splitwise AI Discovery Engine

**Product:** Splitwise Settlement Discovery Engine  
**Scope:** Part 1 only (AI-powered discovery). Not interviews, MVP, or deck.  
**Stack constraint:** GitHub + Vercel + Groq. No Neon.  
**Data constraint:** Public sources only. No logged-in scrape. No Splitwise app scrape. India-first: Play Store (India locale), YouTube comments on India split-expense videos, India App Store.

## Problem we are discovering (not solving yet)

Strategic goal:

> Increase the percentage of **shared expenses that are fully settled within 7 days of being added**.

An expense is settled when every participant’s share has been paid (in-app or recorded as paid outside). The product already shows who owes what. Many balances still sit open for weeks or months.

We are **not** given the user problem. The engine must surface evidence-backed opportunity areas that could move that metric.

## Out of scope for later solutions (must already shape ranking)

The future solution **cannot**:

- Send automated reminders or nudges to people who owe
- Use monetary incentives, rewards, or gamification
- Change how payments or UPI work

The engine **may detect** “people want reminders.” Those themes are labelled **not addressable under constraints**, not recommended as the product bet.

## Goals

1. Mentors can open a **public URL** and run the same coding workflow on a pasted public post.
2. Show a transparent funnel: collected → kept → relevant.
3. Code each relevant item with a **codebook**, not sentiment alone.
4. Rank opportunity areas by frequency, 7-day metric relevance, and addressability under constraints.
5. Show **quiet settlements** separately from complaints (public posts over-represent complainers).
6. Show a **golden set** (~20 hand labels) and where a rule/AI pass disagrees.

## Non-goals (this build)

- User interviews / survey
- Deployed settle MVP
- Moving money, storing UPI, or contacting group members
- Scraping the Splitwise app or logged-in pages

## Users of this engine

- Fellow (you) — to pick a segment and opportunity for later research
- Mentors — to test labelling and read how evidence was produced

## Metric window

| Bucket | Meaning | Counts toward 7-day metric? |
|---|---|---|
| `within_7d` | Text says settled in about a week or less | Yes (success path) |
| `after_7d` | Settled, but delayed | Yes (failure path) |
| `still_open` | Balance left hanging | Yes (failure path) |
| `unknown_timing` | Shared expense discussed, no timing | Context only |
| `outside_metric` | Paywall, couldn’t add expense, not first-person, not about settling | No |

Started = expense **added**. Only what happens between add and day 7 moves the goal.

## Codebook (v1)

Every item is labelled:

- `relevant` — first-person (or clear group) account of sharing/settling expenses
- `india_signal` — India/UPI/INR/flatmate-in-India language if present
- `speaker_role` — `payer` | `debtor` | `both` | `observer` | `unknown`
- `group_type` — `trip` | `flatmates` | `couple` | `colleagues` | `family` | `mixed` | `unknown`
- `settle_status` — `settled` | `open` | `partial` | `unknown`
- `time_to_settle` — buckets above
- `channel` — `app` | `upi` | `cash` | `venmo_paypal` | `mix` | `unknown`
- `barrier` — primary friction (see taxonomy)
- `workaround` — what they did instead
- `valence` — `complaint` | `quiet_success` | `mixed` | `neutral`
- `confidence` — 0–1; below 0.6 → “needs human review”

### Barrier taxonomy

1. `awkward_to_ask` — asking feels rude; waiting it out
2. `wait_for_others` — one person waits for the group / last settler
3. `unclear_balance` — don’t trust or understand the number
4. `record_after_upi` — paid on UPI/cash, forgot to mark settled in app
5. `add_later` — expenses added days later, so 7-day clock is already wrong
6. `small_amount` — not worth chasing
7. `settle_at_end` — trip/month-end batch settle (by design, misses 7 days)
8. `paywall_limits` — can’t add expenses (outside metric)
9. `payment_rails` — in-app pay / withdraw / bank link (cannot change UPI; low addressability)
10. `other`

## Opportunity scoring

```
score = 0.40 * frequency + 0.35 * metric_relevance + 0.25 * addressability
```

- **Frequency:** share of relevant items with that barrier  
- **Metric relevance:** share that are `after_7d` or `still_open` (not paywall, not unknown-only)  
- **Addressability:** High = in-app recording/clarity/payer tools. Medium = social awkwardness without messaging debtors. Low / blocked = debtor nudges, rewards, changing UPI.

## Sources (permitted)

| Source | Method | Why it is allowed |
|---|---|---|
| Apple App Store | Official customer-review RSS (incl. India) | Apple public feed |
| Google Play Store | Public India-locale reviews (`gl=IN`) | Hobby/learning; public listings |
| YouTube comments | Public comments on India/UPI/flatmate/trip videos | Public video pages |
| Hacker News | Official Algolia API | Public comments |
| Reddit archive | Public comments where available | No reddit.com login |

## Functional requirements

1. Homepage states the business metric in one sentence.
2. Live **Label this post** (English, 8+ words). Same codebook as the corpus. Groq `openai/gpt-oss-120b` (fallback `openai/gpt-oss-20b`). Nothing pasted is stored.
3. If Groq is down or no key: show a **saved example**, never a fake live result.
4. Sources & volume table with funnel counts.
5. Journey stages 1–5 with counts and “not stated” separate from “no”.
6. Ranked opportunity cards with score, quotes, addressability, constraint flags.
7. Bias callout: complaints vs quiet success.
8. Browse coded posts (filter by group type / barrier / valence).
9. Golden set table: hand vs engine, disagreements called out.
10. How-it-works + limits.

## Success for this phase

- Deployable on Vercel with `GROQ_API_KEY`
- Mentor can label a post in ~15s
- Findings are hypotheses for later interviews, not claimed as truth
