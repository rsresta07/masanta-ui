import axios from "axios";
import {
  addTagEntry,
  createEntries,
  pickCurrentMonth,
  type BudgetMonth,
  type CategoryLook,
  type EntryInput,
} from "../api";
import { parseQuickAdd } from "./quickadd";

export interface QuickLinePlan {
  /** A split receipt is several entries, saved together. */
  entries: EntryInput[];
  tag?: { tag: string; amount: number; category: string; date: string };
}

export type QuickLineResult =
  | { ok: true; plan: QuickLinePlan }
  | { ok: false; code: "no-month" | "invalid"; message: string };

/** The month an entry dated `date` belongs to; today (or no date) means the current month. */
export function monthForDate(months: BudgetMonth[], date: string, today: string): BudgetMonth | undefined {
  if (!date || date === today) return pickCurrentMonth(months);
  return months.find((m) => date >= m.start_date.slice(0, 10) && date <= m.end_date.slice(0, 10));
}

/** Category -> its usual bucket (most used across every month), with the casing you used before. */
export function learnCategories(months: BudgetMonth[]): Map<string, { name: string; bucket: string }> {
  const counts = new Map<string, Map<string, number>>();
  const names = new Map<string, string>();
  for (const m of months) {
    for (const e of m.expenses ?? []) {
      const key = e.category.toLowerCase();
      names.set(key, names.get(key) ?? e.category);
      const per = counts.get(key) ?? new Map<string, number>();
      per.set(e.bucket, (per.get(e.bucket) ?? 0) + 1);
      counts.set(key, per);
    }
  }
  const out = new Map<string, { name: string; bucket: string }>();
  for (const [key, per] of counts) {
    out.set(key, {
      name: names.get(key) ?? key,
      bucket: [...per.entries()].sort((a, b) => b[1] - a[1])[0][0],
    });
  }
  return out;
}

/**
 * Turns one typed line ("coffee 150 #fun esewa", "+salary 30000", "mart 3000 = food 2000 + home")
 * into the entries it would save. Pure: nothing is sent.
 */
export function planQuickLine(args: {
  line: string;
  date: string;
  today: string;
  months: BudgetMonth[];
  looks?: CategoryLook[];
}): QuickLineResult {
  const { line, date, today, months, looks = [] } = args;
  const month = monthForDate(months, date, today);
  if (!month) {
    return { ok: false, code: "no-month", message: "No month covers that date." };
  }
  const parsed = parseQuickAdd(line, (month.accounts ?? []).map((a) => a.account));
  if (!parsed) {
    return { ok: false, code: "invalid", message: 'Type a name and an amount, e.g. "coffee 150 #fun esewa".' };
  }
  if (parsed.error) return { ok: false, code: "invalid", message: parsed.error };

  const known = learnCategories(months);
  for (const l of looks) {
    if (l.bucket) known.set(l.name.toLowerCase(), { name: l.name, bucket: l.bucket });
  }
  const k = known.get(parsed.category.toLowerCase());
  const bucket = parsed.bucket ?? k?.bucket ?? "Fundamentals";
  const category = k?.name ?? parsed.category;
  const base = { name: "", date: date || today, account: parsed.account ?? "", to_account: "", note: "" };

  let entries: EntryInput[];
  if (parsed.income) {
    entries = [{ ...base, kind: "income", category, bucket: "", amount: parsed.amount }];
  } else if (parsed.splits?.length) {
    entries = parsed.splits.map((p) => {
      const pk = known.get(p.category.toLowerCase());
      return {
        ...base,
        kind: "expense",
        name: category,
        category: pk?.name ?? p.category,
        bucket: p.bucket ?? pk?.bucket ?? bucket,
        amount: p.amount,
      };
    });
  } else {
    entries = [{ ...base, kind: "expense", category, bucket, amount: parsed.amount }];
  }

  return {
    ok: true,
    plan: {
      entries,
      tag:
        parsed.tag && !parsed.income
          ? { tag: parsed.tag, amount: parsed.amount, category: parsed.splits ? parsed.category : category, date: base.date }
          : undefined,
    },
  };
}

/** Sends a plan. The tag is an extra: if only it fails the entry still counts as saved. */
export async function savePlan(plan: QuickLinePlan): Promise<{ tagSaved: boolean }> {
  await createEntries(plan.entries);
  if (!plan.tag) return { tagSaved: true };
  try {
    await addTagEntry(plan.tag);
    return { tagSaved: true };
  } catch {
    return { tagSaved: false };
  }
}

/** True when the request never reached the server (offline, DNS, server down). */
export function isNetworkError(err: unknown): boolean {
  return axios.isAxiosError(err) && !err.response;
}
