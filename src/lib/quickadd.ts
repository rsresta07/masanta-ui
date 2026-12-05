export const BUCKET_NAMES = ["Fundamentals", "Fun Bucket", "Future You"] as const;

export interface QuickAddSplit {
  category: string;
  amount: number;
  bucket?: string;
}

export interface QuickAddResult {
  category: string;
  amount: number;
  bucket?: string;
  account?: string;
  income: boolean;
  /** "#dashain": any #word that is not a bucket. Tracks spend across categories. */
  tag?: string;
  /** "mart 3000 = food 2000 + household 700 + snacks": one receipt across categories. */
  splits?: QuickAddSplit[];
  /** Set when the line cannot be used; show it to the person. */
  error?: string;
}

function matchBucket(tag: string): string | undefined {
  const t = tag.toLowerCase();
  if (!t) return undefined;
  const aliases: Record<string, string> = {
    fund: "Fundamentals",
    need: "Fundamentals",
    needs: "Fundamentals",
    fun: "Fun Bucket",
    want: "Fun Bucket",
    wants: "Fun Bucket",
    future: "Future You",
    save: "Future You",
    saving: "Future You",
    savings: "Future You",
  };
  if (aliases[t]) return aliases[t];
  return BUCKET_NAMES.find((b) => b.toLowerCase().replace(/\s/g, "").startsWith(t));
}

/**
 * Parses one line such as "coffee 150 #fun esewa" or "+salary 30000 cash".
 * The first number is the amount, "#word" picks the bucket, a word equal to an
 * account name picks the account, a leading "+" marks income; the rest is the category.
 */
export function parseQuickAdd(
  input: string,
  accounts: string[],
): QuickAddResult | null {
  const eq = input.indexOf("=");
  if (eq >= 0) return parseSplit(input.slice(0, eq), input.slice(eq + 1), accounts);
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  let income = false;
  let amount: number | undefined;
  let bucket: string | undefined;
  let account: string | undefined;
  let tag: string | undefined;
  const words: string[] = [];

  for (let raw of tokens) {
    if (raw.startsWith("+") && words.length === 0 && amount === undefined) {
      income = true;
      raw = raw.slice(1);
      if (!raw) continue;
    }
    if (raw.startsWith("#")) {
      const word = raw.slice(1);
      const matched = matchBucket(word);
      if (matched) bucket = matched;
      else if (/^[a-z0-9][a-z0-9_-]{0,29}$/i.test(word)) tag = word.toLowerCase();
      continue;
    }
    const num = Number(raw.replace(/,/g, ""));
    if (amount === undefined && raw !== "" && Number.isFinite(num) && num > 0) {
      amount = num;
      continue;
    }
    const acc = accounts.find((a) => a.toLowerCase() === raw.toLowerCase());
    if (acc && words.length > 0) {
      account = acc;
      continue;
    }
    words.push(raw);
  }

  if (amount === undefined || words.length === 0) return null;
  const category = words.join(" ");
  return {
    category: category.charAt(0).toUpperCase() + category.slice(1),
    amount,
    bucket,
    account,
    income,
    tag,
  };
}

const NEEDS_AMOUNT = "Give each part an amount, or leave one part without an amount to take the rest.";

/** Splits one total across categories: "mart 3000 = food 2000 + household 700 + snacks". */
function parseSplit(head: string, tail: string, accounts: string[]): QuickAddResult | null {
  const main = parseQuickAdd(head, accounts);
  if (!main || main.error) return main;
  if (main.income) return { ...main, error: "Splitting works for expenses only." };

  const parts = tail.split("+").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return { ...main, error: "Split into at least two parts, e.g. food 2000 + household 700." };

  const splits: QuickAddSplit[] = [];
  let withAmount = 0;
  let missing = -1;
  for (const [i, part] of parts.entries()) {
    const words: string[] = [];
    let amount: number | undefined;
    let bucket: string | undefined;
    for (const raw of part.split(/\s+/)) {
      if (raw.startsWith("#")) {
        bucket = matchBucket(raw.slice(1)) ?? bucket;
        continue;
      }
      const num = Number(raw.replace(/,/g, ""));
      if (amount === undefined && Number.isFinite(num) && num > 0 && raw !== "") {
        amount = num;
        continue;
      }
      words.push(raw);
    }
    if (words.length === 0) return { ...main, error: "Every part needs a category name." };
    const name = words.join(" ");
    if (amount === undefined) {
      if (missing >= 0) return { ...main, error: NEEDS_AMOUNT };
      missing = i;
    } else {
      withAmount += amount;
    }
    splits.push({
      category: name.charAt(0).toUpperCase() + name.slice(1),
      amount: amount ?? 0,
      bucket: bucket ?? main.bucket,
    });
  }

  const rest = Math.round((main.amount - withAmount) * 100) / 100;
  if (missing >= 0) {
    if (rest <= 0) return { ...main, error: "The parts already add up to the total, so there is nothing left for the last part." };
    splits[missing].amount = rest;
  } else if (Math.abs(rest) > 0.5) {
    return {
      ...main,
      error: `The parts add up to ${withAmount.toLocaleString("en-US")}, not ${main.amount.toLocaleString("en-US")}.`,
    };
  }
  return { ...main, splits };
}
