/**
 * Batch codebook pass over data/raw.json.
 * Deterministic rules so corpus counts are reproducible without an API key.
 * Live mentor labelling uses Groq with the SAME schema (lib/codebook.ts).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw = JSON.parse(readFileSync(join(ROOT, "data", "raw.json"), "utf8"));

function codeText(text, extras = {}) {
  const t = text.toLowerCase();
  const wordCount = text.trim().split(/\s+/).length;

  const offTopic =
    /dark mode|light mode|refund|charged me|subscription|autopay|apple to get refund|fraud/.test(
      t
    ) && !/owe|settle|venmo|upi|roommate|flatmate|trip/.test(t);

  const paywall =
    /paywall|pro feature|plus membership|free (plan|tier|version)|limit(ed)? (of|to)|entries per day|daily limit|3 entries|4 entries|five entries/.test(
      t
    );

  const settleStory =
    /settle|owing|owes|owed|reimburse|who owes|paid me|pay me|still unpaid|outstanding|mark as paid|venmo|upi|gpay|phonepe|paytm|split (bills|expenses|the bill|cost)|splitwise|tricount|roommates?|flatmates?|housemates?|group (trip|expenses|bills)|group vacation|travel(l)?ing with|end of (the )?trip|hisaab|hisab|udhaar|udhar|shared expenses|with friends/.test(
      t
    );

  const genericPraise =
    wordCount < 16 &&
    /great app|love this|easy to use|best app|so easy|highly recommend/.test(t) &&
    !settleStory;

  let relevant =
    wordCount >= 8 &&
    (/\b(i|we|my|our|me|i've|i'm)\b/.test(t) ||
      /friends|group|roommates?|flatmates?/.test(t)) &&
    settleStory &&
    !offTopic &&
    !genericPraise;
  if (
    wordCount >= 8 &&
    /awkward to (have to )?remind|remind a friend|auto reminders if a payment/.test(
      t
    )
  ) {
    relevant = true;
  }

  let group_type = "unknown";
  if (/flatmate|roommate|housemate|\brent\b|wifi bill|internet bill|grocer/.test(t))
    group_type = "flatmates";
  else if (/partner|girlfriend|boyfriend|spouse|husband|wife|couple/.test(t))
    group_type = "couple";
  else if (/colleague|coworker|office|team lunch/.test(t)) group_type = "colleagues";
  else if (/family|parents|sibling|co-parent/.test(t)) group_type = "family";
  else if (/trip|vacation|travel|hostel|airbnb|weekend|umrah|road trip/.test(t))
    group_type = "trip";

  let speaker_role = "unknown";
  if (
    /they (still )?owe|paid for (everyone|the group)|i paid|i'm owed|im owed|money i am owed|people owe me/.test(
      t
    )
  )
    speaker_role = "payer";
  else if (/i owe|i still owe|remind me to pay/.test(t)) speaker_role = "debtor";
  else if (/we settled|we split|our group/.test(t)) speaker_role = "both";

  let channel = "unknown";
  if (/upi|gpay|google pay|phonepe|paytm/.test(t)) channel = "upi";
  else if (/venmo|paypal|zelle/.test(t)) channel = "venmo_paypal";
  else if (/\bcash\b/.test(t)) channel = "cash";
  else if (/whatsapp/.test(t)) channel = "mix";
  else if (/in-app|splitwise pay/.test(t)) channel = "app";

  const settle_at_end =
    /end of (the )?trip|settled at the end|once the trip was over|at the end we|reimbursed at a later time|settle up at the end/.test(
      t
    );
  const still_open =
    /still owe|never paid|hasn'?t paid|months later|weeks later|open balance|outstanding|people don'?t pay/.test(
      t
    );
  const within =
    /same (night|day)|settled immediately|within (a )?(day|few days|week)|real time/.test(
      t
    ) && /input|add|enter|paid|settle/.test(t);

  let time_to_settle = "unknown_timing";
  let settle_status = "unknown";
  if (within && !settle_at_end) {
    time_to_settle = "within_7d";
    settle_status = "settled";
  } else if (settle_at_end) {
    time_to_settle = "after_7d";
    settle_status = "settled";
  } else if (still_open) {
    time_to_settle = "still_open";
    settle_status = "open";
  }

  if (paywall && !still_open && !settle_at_end) {
    time_to_settle = "outside_metric";
  }

  const awkward =
    /awkward|uncomfortable to ask|hate reminding|have to remind|remind a friend|chase (them|friends|people)|call them and say|message.*paying/.test(
      t
    ) ||
    (/reminder/.test(t) && /settled|owe|debt|payment isn'?t/.test(t));

  const waitOthers =
    /wait for (everyone|others|the group)|last (one|person) to pay|until everyone/.test(
      t
    );
  const unclear =
    /wrong (split|amount|balance)|don'?t trust|doesn'?t add up|confusing split|uneven/.test(
      t
    );
  const recordGap =
    /whatsapp is better|tell them i am paying|paid (on )?(upi|gpay|venmo)|mark as paid|does not redirect to google pay/.test(
      t
    );
  const addLater = /forgot to add|add(ed)? (it )?later|couldn'?t add/.test(t);
  const small = /small amount|not worth chasing|few (rupees|dollars|bucks)/.test(t);
  const rails =
    /withdraw|wallet icon|splitwise pay|held up|deposit|link (your )?bank/.test(t) &&
    /money|pay|transfer/.test(t);

  let barrier = "other";
  if (awkward) barrier = "awkward_to_ask";
  else if (recordGap) barrier = "record_after_upi";
  else if (waitOthers) barrier = "wait_for_others";
  else if (unclear) barrier = "unclear_balance";
  else if (addLater) barrier = "add_later";
  else if (small) barrier = "small_amount";
  else if (settle_at_end) barrier = "settle_at_end";
  else if (paywall) barrier = "paywall_limits";
  else if (rails) barrier = "payment_rails";
  else if (
    group_type === "trip" &&
    /helped|easy|lifesaver|perfect|track/.test(t) &&
    !paywall
  ) {
    barrier = "settle_at_end";
    if (time_to_settle === "unknown_timing") {
      time_to_settle = "after_7d";
      settle_status = "settled";
    }
  }

  let valence = "neutral";
  const stars = extras.rating;
  if (paywall || /hate|worst|scam|charged|useless/.test(t) || stars === 1)
    valence = "complaint";
  if (
    settle_at_end ||
    /lifesaver|keeps everyone honest|perfect app for group|helped us during/.test(t) ||
    (stars === 5 && settleStory && !paywall)
  ) {
    valence = valence === "complaint" ? "mixed" : "quiet_success";
  }
  if (still_open || awkward) {
    valence = valence === "quiet_success" ? "mixed" : "complaint";
  }

  const india_signal =
    /\b(india|indian|upi|gpay|phonepe|paytm|inr|₹|rupee|bengaluru|bangalore|mumbai|delhi|hyderabad|pune|chennai|noida|gurgaon|gurugram|umrah|rajasthan)\b/i.test(
      text
    ) || extras.country === "in";

  let confidence = 0.4;
  if (relevant) confidence += 0.2;
  if (barrier !== "other") confidence += 0.2;
  if (group_type !== "unknown") confidence += 0.1;
  if (time_to_settle !== "unknown_timing") confidence += 0.1;
  confidence = Math.min(0.9, Number(confidence.toFixed(2)));

  return {
    relevant,
    india_signal,
    speaker_role,
    group_type,
    settle_status,
    time_to_settle,
    channel,
    barrier,
    workaround: /excel|spreadsheet|whatsapp|tricount/.test(t)
      ? "outside_app"
      : "unknown",
    valence,
    confidence,
    needs_review: confidence < 0.6,
  };
}

const coded = raw.items.map((item) => ({
  ...item,
  label: codeText(item.text, { country: item.country, rating: item.rating }),
}));

const relevant = coded.filter((x) => x.label.relevant);

writeFileSync(
  join(ROOT, "data", "corpus.json"),
  JSON.stringify(
    {
      codedAt: new Date().toISOString(),
      coder: "deterministic_codebook_v2",
      liveCoder: "groq openai/gpt-oss-120b with the same schema",
      methods: raw.methods,
      collectedCount: raw.collectedCount,
      uniqueCount: raw.uniqueCount,
      relevantCount: relevant.length,
      items: coded,
    },
    null,
    2
  )
);

const slim = relevant.map((i) => ({
  id: i.id,
  source: i.source,
  sourceDetail: i.sourceDetail,
  country: i.country,
  url: i.url,
  date: i.date,
  rating: i.rating,
  text: i.text.slice(0, 500),
  label: i.label,
}));

writeFileSync(join(ROOT, "data", "relevant.json"), JSON.stringify(slim));

console.log(`coded ${coded.length} unique; relevant ${relevant.length}`);
const br = {};
for (const i of relevant) br[i.label.barrier] = (br[i.label.barrier] || 0) + 1;
console.log(br);
