import type { BudgetMonth, CategoryLook } from "../api";

/** Emoji and colors offered when styling a category. */
export const ICON_CHOICES = [
  "🍽️", "🍔", "☕", "🧋", "🥬", "🍬", "🛍️", "👕", "🚌", "🚋", "🏍️", "⛽", "✈️", "🏠", "🧾", "💡",
  "🌐", "📱", "🩺", "💅", "🎓", "📖", "🍿", "🎮", "🎁", "🐶", "🏋️", "🛠️", "💼", "💰", "🪙", "🏦",
  "📈", "🎯", "🤝", "🎉",
];
export const COLOR_CHOICES = [
  "#ef5350", "#e91e63", "#9c27b0", "#7e57c2", "#3f51b5", "#2196f3", "#00acc1", "#26a69a",
  "#4caf50", "#8bc34a", "#ffb300", "#ff7043", "#8d6e63", "#607d8b",
];

// For categories nobody styled yet: a word in the name picks the emoji. The last one groups what can stand in for each other.
const WORDS: [RegExp, string, ("food" | "ride")?][] = [
  [/grocer|vegetable|kirana|bhat ?bhateni|supermarket|big ?mart/, "🥬"],
  [/coffee|cafe/, "☕", "food"],
  [/tea|chiya|boba/, "🧋", "food"],
  [/candy|snack|sweet|bakery/, "🍬", "food"],
  [/eat|food|dining|lunch|dinner|breakfast|restaurant|momo/, "🍔", "food"],
  [/rent|house|home/, "🏠"],
  [/bike|scooter/, "🏍️", "ride"],
  [/petrol|fuel/, "⛽", "ride"],
  [/bus|transit|transport|taxi|ride|commut/, "🚌", "ride"],
  [/travel|trip|flight/, "✈️"],
  [/shop|cloth|mart/, "🛍️"],
  [/internet|wifi/, "🌐"],
  [/phone|sim|recharge|mobile/, "📱"],
  [/bill|util|electric|water|tax|fee|fine|insur/, "🧾"],
  [/health|doctor|medic|pharma/, "🩺"],
  [/beauty|care|salon|hair/, "💅"],
  [/school|college|educat|course|tuition/, "🎓"],
  [/book|station/, "📖"],
  [/movie|fun|entertain|netflix|hangout/, "🍿"],
  [/gift|festival|dashain|tihar/, "🎁"],
  [/invest|share|sip|stock/, "📈"],
  [/saving|fund|goal/, "🎯"],
  [/salary|income|bonus|freelance|allowance/, "💰"],
  [/deposit|bank|interest/, "🏦"],
  [/lent|loan|shar/, "🤝"],
];

/** The first category that is about the same thing as `text`: "Bhatbhateni" goes to Groceries, "petrol" to Transportation. */
export function sameSort<T extends { name: string }>(text: string, options: readonly T[]): T | undefined {
  // Only at the start of a word, or "toffee" would be a fee.
  const words = text.trim().toLowerCase().split(/\s+/);
  const at = WORDS.findIndex(([re]) => words.some((_, i) => words.slice(i).join(" ").search(re) === 0));
  if (at < 0) return undefined;
  const sortOf = (name: string) => WORDS.findIndex(([re]) => re.test(name.toLowerCase()));
  const group = WORDS[at][2];
  return options.find((o) => sortOf(o.name) === at) ?? (group ? options.find((o) => WORDS[sortOf(o.name)]?.[2] === group) : undefined);
}

function hash(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + (c.codePointAt(0) ?? 0)) >>> 0;
  return h;
}

export interface Look {
  icon: string;
  color: string;
}

/** The icon and color of a category: the saved ones, else a steady guess from its name. */
export function lookOf(name: string, looks: readonly CategoryLook[] | undefined): Look {
  const key = name.trim().toLowerCase();
  const saved = looks?.find((l) => l.name.toLowerCase() === key);
  return {
    icon: saved?.icon || WORDS.find(([re]) => re.test(key))?.[1] || name.trim().charAt(0).toUpperCase() || "?",
    color: saved?.color || COLOR_CHOICES[hash(key) % COLOR_CHOICES.length],
  };
}

export interface CategoryOption {
  name: string;
  bucket: string;
}

/** The categories to offer in a form, most used first. Income ones have no bucket. */
export function categoryOptions(
  kind: "expense" | "income",
  looks: readonly CategoryLook[],
  months: readonly BudgetMonth[],
): CategoryOption[] {
  const out = new Map<string, CategoryOption>();
  const add = (name: string, bucket: string) => {
    const key = name.toLowerCase();
    if (!out.has(key)) out.set(key, { name, bucket });
  };
  const spentOn = new Map<string, string>();
  const earnedFrom = new Set<string>();
  for (const m of months) {
    for (const e of m.expenses) if (!spentOn.has(e.category.toLowerCase())) spentOn.set(e.category.toLowerCase(), e.bucket);
    for (const i of m.incomes) earnedFrom.add(i.source.toLowerCase());
  }
  for (const l of looks) {
    const key = l.name.toLowerCase();
    const bucket = l.bucket || spentOn.get(key) || "";
    if (kind === "expense" ? bucket !== "" : bucket === "" || earnedFrom.has(key)) add(l.name, kind === "expense" ? bucket : "");
  }
  for (const m of months) {
    if (kind === "expense") for (const e of m.expenses) add(e.category, e.bucket);
    else for (const i of m.incomes) add(i.source, "");
  }
  return [...out.values()];
}
