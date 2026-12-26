export const BARRIERS = [
  "awkward_to_ask",
  "wait_for_others",
  "unclear_balance",
  "record_after_upi",
  "add_later",
  "small_amount",
  "settle_at_end",
  "paywall_limits",
  "payment_rails",
  "other",
] as const;

export type Barrier = (typeof BARRIERS)[number];

export type CodebookLabel = {
  relevant: boolean;
  india_signal: boolean;
  speaker_role: "payer" | "debtor" | "both" | "observer" | "unknown";
  group_type:
    | "trip"
    | "flatmates"
    | "couple"
    | "colleagues"
    | "family"
    | "mixed"
    | "unknown";
  settle_status: "settled" | "open" | "partial" | "unknown";
  time_to_settle:
    | "within_7d"
    | "after_7d"
    | "still_open"
    | "unknown_timing"
    | "outside_metric";
  channel:
    | "app"
    | "upi"
    | "cash"
    | "venmo_paypal"
    | "mix"
    | "unknown";
  barrier: Barrier;
  barriers?: Barrier[];
  workaround: string;
  valence: "complaint" | "quiet_success" | "mixed" | "neutral";
  confidence: number;
  rationale?: string;
  needs_review?: boolean;
};

export const CODEBOOK_PROMPT = `You are a research coder for a Splitwise product-discovery study.

Business metric: % of shared expenses fully settled within 7 days of being added.
Settled = every participant's share paid, in-app or recorded as paid outside.

Return ONLY a JSON object with this exact shape:
{
  "relevant": boolean,
  "india_signal": boolean,
  "speaker_role": "payer" | "debtor" | "both" | "observer" | "unknown",
  "group_type": "trip" | "flatmates" | "couple" | "colleagues" | "family" | "mixed" | "unknown",
  "settle_status": "settled" | "open" | "partial" | "unknown",
  "time_to_settle": "within_7d" | "after_7d" | "still_open" | "unknown_timing" | "outside_metric",
  "channel": "app" | "upi" | "cash" | "venmo_paypal" | "mix" | "unknown",
  "barrier": "awkward_to_ask" | "wait_for_others" | "unclear_balance" | "record_after_upi" | "add_later" | "small_amount" | "settle_at_end" | "paywall_limits" | "payment_rails" | "other",
  "workaround": string,
  "valence": "complaint" | "quiet_success" | "mixed" | "neutral",
  "confidence": number,
  "rationale": string
}

Rules:
- relevant=true only for first-person (or the author's own group) accounts of sharing or settling expenses. Generic "great app" with no settle story is false.
- time_to_settle=within_7d only if the text says it was squared quickly (same day/night, a few days, within a week).
- time_to_settle=after_7d if they settled at end of a multi-day trip or after weeks.
- time_to_settle=still_open if balances linger.
- time_to_settle=outside_metric for paywalls, not being able to add expenses, or not about settlement.
- barrier=awkward_to_ask when chasing friends feels rude.
- barrier=record_after_upi when they paid outside the app and the ledger stayed open.
- barrier=settle_at_end when groups intentionally wait until the trip/month ends.
- Do not treat "send auto reminders to people who owe" as a recommended product; you may still code the underlying awkwardness.
- confidence 0-1. If unsure, use < 0.6.
- rationale: one short sentence citing words from the post.
- Never give payment or investment advice. Never invent facts not in the post.`;

export const BARRIER_META: Record<
  Barrier,
  {
    title: string;
    addressability: "high" | "medium" | "low" | "blocked";
    why: string;
  }
> = {
  awkward_to_ask: {
    title: "Awkward to ask for the money",
    addressability: "medium",
    why: "Social cost sits with the person who is owed. A product can help that person without messaging the debtor.",
  },
  wait_for_others: {
    title: "Waiting for the last person in the group",
    addressability: "medium",
    why: "Partial settle and who-is-blocking clarity can help without auto-nudging debtors.",
  },
  unclear_balance: {
    title: "Don’t trust or understand the balance",
    addressability: "high",
    why: "Explanation of the number is in-app and allowed.",
  },
  record_after_upi: {
    title: "Paid on UPI / cash, ledger still open",
    addressability: "high",
    why: "Recording a payment that already happened does not change UPI rails.",
  },
  add_later: {
    title: "Expense added days after spending",
    addressability: "high",
    why: "Faster capture from the payer’s side. Does not require debtor nudges.",
  },
  small_amount: {
    title: "Amount too small to chase",
    addressability: "low",
    why: "Often a fair choice. Rolling small balances into one settle is optional.",
  },
  settle_at_end: {
    title: "Intentionally settle at end of trip / month",
    addressability: "medium",
    why: "The 7-day metric fights a real user habit. A mid-trip mini-settle is addressable; forcing daily settle is not.",
  },
  paywall_limits: {
    title: "Couldn’t add expenses (limits / paywall)",
    addressability: "low",
    why: "Outside the 7-day metric: the expense often never enters the funnel.",
  },
  payment_rails: {
    title: "In-app pay / withdraw friction",
    addressability: "blocked",
    why: "Assignment forbids changing how payments or UPI work.",
  },
  other: {
    title: "Other / mixed",
    addressability: "low",
    why: "Needs a human read before ranking.",
  },
};
