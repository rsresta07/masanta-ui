/**
 * Nepali (Bikram Sambat) and English months, for picking dates and reading month names only. Same table as
 * `bs/` in masanta-api and `src/core/bs.ts` in masanta-app; the API decides which month an entry falls in.
 *
 * A DAY is a whole number (days since 1 Jan 1970) and a MONTH is year * 12 + index, so the next is just +1.
 * A month number means nothing without its calendar, so every function that takes one asks for both.
 */
export type Calendar = "nepali" | "english";
const NAMES: Record<Calendar, string[]> = {
  nepali: ["Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"],
  english: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
export const monthNames = (cal: Calendar) => NAMES[cal];

const FIRST = 2078;
const LAST = 2089;
const LENGTHS: Record<number, number[]> = {
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
};

/** "2026-12-25" -> day number. NaN when it is not a real date. */
export function toDay(iso: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return NaN;
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== iso ? NaN : ms / 86_400_000;
}
export const toISO = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);
export const isDate = (iso: string) => !Number.isNaN(toDay(iso));
/** The calendar day a moment falls on, where the person is. */
export const localDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
/** 0 = Sunday. 1 Jan 1970 was a Thursday. */
export const weekday = (day: number) => (((day + 4) % 7) + 7) % 7;

const ANCHOR = toDay("2021-04-14"); // 1 Baisakh 2078
// Years outside the table reuse the nearest one: a day off at most, never a crash.
const lengths = (year: number) => LENGTHS[Math.min(LAST, Math.max(FIRST, year))];
const yearDays = (year: number) => lengths(year).reduce((s, d) => s + d, 0);
function yearStart(year: number): number {
  let t = ANCHOR;
  for (let y = FIRST; y < year; y++) t += yearDays(y);
  for (let y = FIRST - 1; y >= year; y--) t -= yearDays(y);
  return t;
}

export const bsMonth = (year: number, index: number) => year * 12 + index;
export const bsYear = (m: number) => Math.floor(m / 12);
export const bsIndex = (m: number) => ((m % 12) + 12) % 12;
export const monthLabel = (m: number, cal: Calendar) => `${NAMES[cal][bsIndex(m)]} ${bsYear(m)}`;

/** "Mangsir 2083" or "December 2026" -> the month and its calendar: no name is in both. */
export function parseLabel(label: string): { month: number; calendar: Calendar } | null {
  const [name, year] = label.trim().toLowerCase().split(/\s+/);
  if (!/^\d{4}$/.test(year ?? "")) return null;
  for (const calendar of ["nepali", "english"] as const) {
    const i = NAMES[calendar].findIndex((n) => n.toLowerCase() === name);
    if (i >= 0) return { month: bsMonth(Number(year), i), calendar };
  }
  return null;
}

/** First and last day of a month, both inside it. */
export function monthRange(m: number, cal: Calendar): [number, number] {
  if (cal === "english") {
    const first = (n: number) => Date.UTC(bsYear(n), bsIndex(n), 1) / 86_400_000;
    return [first(m), first(m + 1) - 1];
  }
  let start = yearStart(bsYear(m));
  const l = lengths(bsYear(m));
  for (let i = 0; i < bsIndex(m); i++) start += l[i];
  return [start, start + l[bsIndex(m)] - 1];
}

/** The month a day falls in. */
export function monthOfDay(day: number, cal: Calendar): number {
  const date = new Date(day * 86_400_000);
  if (cal === "english") return bsMonth(date.getUTCFullYear(), date.getUTCMonth());
  let year = date.getUTCFullYear() + 55;
  while (yearStart(year + 1) <= day) year++;
  while (yearStart(year) > day) year--;
  let start = yearStart(year);
  const l = lengths(year);
  let i = 0;
  while (i < 11 && day >= start + l[i]) start += l[i++];
  return bsMonth(year, i);
}

/** The day of its month: 25 Dec 2026 is the 10th of Poush. */
export const dayOfMonth = (day: number, cal: Calendar) => day - monthRange(monthOfDay(day, cal), cal)[0] + 1;

/** "10 Poush 2083" or "25 December 2026" */
export const dateInWords = (day: number, cal: Calendar) => `${dayOfMonth(day, cal)} ${monthLabel(monthOfDay(day, cal), cal)}`;
