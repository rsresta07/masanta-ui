import axios from "axios";
import {
  addTagEntry,
  createEntries,
  pickCurrentMonth,
  type BudgetMonth,
  type CategoryLook,
  type EntryInput,
} from "../api";
import { categoryOptions, sameSort } from "./look";
import { SAVINGS_BUCKET } from "./money";
import { usualAccount } from "./currency";
import { parseQuickAdd } from "./quickadd";
import { near, plain } from "./smart";
import { matchTitle, suggestionsFor, type UsedTitle } from "./titles";

export interface QuickLinePlan {
  /** A split receipt is several entries, saved together. */
  entries: EntryInput[];
  tag?: { tag: string; amount: number; category: string; date: string };
  /** Nothing says which category this is, so the title stands in for it. Ask before saving. */
  unsure: boolean;
  /** The line names no account, so it is the usual one. Never save that unseen. */
  accountGuessed: boolean;
}

/** What the person changed in what was understood. */
export interface QuickPick {
  category?: string;
  bucket?: string;
  account?: string;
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

interface Filed {
  /** Empty when it is the category itself. */
  name: string;
  category: string;
  bucket: string;
}

/** Finds the category for some words: its name, a title used before, a category among the words, or one about the same thing. */
function file(what: string, kind: "expense" | "income", titles: readonly UsedTitle[], looks: CategoryLook[], months: BudgetMonth[]): Filed | undefined {
  const options = categoryOptions(kind, looks, months);
  const used = suggestionsFor(kind, titles, []);
  const text = plain(what);
  const own = options.find((o) => plain(o.name) === text);
  if (own) return { name: "", category: own.name, bucket: own.bucket };
  const known = matchTitle(what, used);
  if (known) return { name: known.title, category: known.category, bucket: known.bucket };

  // "Bhatbhateni groceries": a category at the end or the start, and the title is the rest.
  const words = what.split(" ");
  for (let n = words.length - 1; n > 0; n--) {
    for (const [part, rest] of [[words.slice(-n), words.slice(0, -n)], [words.slice(0, n), words.slice(n)]]) {
      const o = options.find((x) => plain(x.name) === plain(part.join(" ")));
      const name = rest.join(" ");
      if (o) return { name: name.charAt(0).toUpperCase() + name.slice(1), category: o.name, bucket: o.bucket };
    }
  }
  const typo = options.find((o) => near(text, plain(o.name)));
  if (typo) return { name: "", category: typo.name, bucket: typo.bucket };
  const like =
    used.find((s) => near(text, plain(s.title))) ??
    used.find((s) => `${plain(s.title)} `.startsWith(`${text} `) || `${text} `.startsWith(`${plain(s.title)} `));
  if (like) return { name: near(text, plain(like.title)) ? like.title : what, category: like.category, bucket: like.bucket };
  const sort = sameSort(what, kind === "income" ? options : options.filter((o) => o.bucket !== SAVINGS_BUCKET));
  return sort && { name: what, category: sort.name, bucket: sort.bucket };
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
  /** Titles used before, with their category. */
  titles?: readonly UsedTitle[];
  pick?: QuickPick;
  /** The account used last. Given, a line that names none gets the usual one. */
  lastAccount?: string;
}): QuickLineResult {
  const { line, date, today, months, looks = [], titles = [], pick = {}, lastAccount } = args;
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
  const usual = (category: string) => known.get(category.toLowerCase());
  const split = !!parsed.splits?.length;
  // Savings are named after a goal, never guessed; a split receipt has a category for each part.
  const filed = split || parsed.bucket === SAVINGS_BUCKET ? undefined : file(parsed.what, parsed.income ? "income" : "expense", titles, looks, months);
  const picked = split ? undefined : pick.category?.trim();
  const category = picked || filed?.category || usual(parsed.what)?.name || parsed.what;
  const bucket = parsed.bucket ?? ((picked && pick.bucket) || (picked ? undefined : filed?.bucket) || usual(category)?.bucket || "Fundamentals");
  const unsure = !split && (pick.category === undefined ? !filed && parsed.bucket !== SAVINGS_BUCKET : !picked);
  const title = filed ? filed.name || filed.category : parsed.what;
  const name = title.toLowerCase() === category.toLowerCase() ? "" : title;
  const named = pick.account ?? parsed.account ?? "";
  const account = named || (lastAccount === undefined ? "" : usualAccount(month.accounts ?? [], lastAccount));
  const base = { name, date: date || today, account, to_account: "", note: "" };

  let entries: EntryInput[];
  if (parsed.income) {
    entries = [{ ...base, kind: "income", category, bucket: "", amount: parsed.amount }];
  } else if (split && parsed.splits) {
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
      unsure,
      accountGuessed: account !== named,
      tag:
        parsed.tag && !parsed.income
          ? { tag: parsed.tag, amount: parsed.amount, category, date: base.date }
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
