import { SAVINGS_BUCKET } from "./money";
import { find } from "./smart";

/** A title used before, with what it was filed under the last time. For a loan the title is the person. */
export interface UsedTitle {
  title: string;
  kind: string;
  category: string;
  bucket: string;
}
export interface Suggestion {
  title: string;
  /** Empty for a loan, which has none. */
  category: string;
  bucket: string;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** What to suggest for one type of entry: titles used before, then the names of its categories. `type` is what the form offers, so "saving" too. */
export function suggestionsFor(type: string, used: readonly UsedTitle[], categories: readonly { name: string; bucket: string }[]): Suggestion[] {
  const loan = type === "lent" || type === "borrowed";
  const out = new Map<string, Suggestion>();
  const add = (s: Suggestion) => {
    const key = s.title.trim().toLowerCase();
    if (key && !out.has(key)) out.set(key, s);
  };
  for (const u of used) {
    const saving = u.kind === "expense" && u.bucket === SAVINGS_BUCKET;
    const fits = loan ? u.kind === "lent" || u.kind === "borrowed" : type === "saving" ? saving : u.kind === type && !saving;
    // A goal or category that is gone would only lead to an error.
    if (fits && (type !== "saving" || categories.some((c) => same(c.name, u.category)))) add({ title: u.title, category: loan ? "" : u.category, bucket: loan ? "" : u.bucket });
  }
  if (!loan) for (const c of categories) add({ title: c.name, category: c.name, bucket: c.bucket });
  return [...out.values()];
}

/** The suggestions for what was typed so far: those that start with it first, those with a small typo last. */
export const suggest = (typed: string, from: readonly Suggestion[], limit = 5): Suggestion[] => find(typed, from, (s) => s.title).slice(0, limit);

/** The suggestion with exactly this title, however it is written. */
export const matchTitle = (typed: string, from: readonly Suggestion[]) => (typed.trim() ? from.find((s) => same(s.title, typed)) : undefined);
