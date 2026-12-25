import { BS_MONTH_NAMES } from "./format";

/**
 * The Nepali (Bikram Sambat) calendar, for picking dates only. Same table as `bs/` in budget-predictor-api
 * and `src/core/bs.ts` in budget-predictor-mobile; the API decides which month an entry falls in.
 *
 * A DAY is a whole number (days since 1 Jan 1970) and a MONTH is year * 12 + index, so the next is just +1.
 */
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
export const monthDays = (m: number) => lengths(bsYear(m))[bsIndex(m)];
export const monthLabel = (m: number) => `${BS_MONTH_NAMES[bsIndex(m)]} ${bsYear(m)}`;

/** First and last day of a month, both inside it. */
export function monthRange(m: number): [number, number] {
  let start = yearStart(bsYear(m));
  const l = lengths(bsYear(m));
  for (let i = 0; i < bsIndex(m); i++) start += l[i];
  return [start, start + l[bsIndex(m)] - 1];
}

/** The Nepali month a day falls in. */
export function monthOfDay(day: number): number {
  let year = new Date(day * 86_400_000).getUTCFullYear() + 55;
  while (yearStart(year + 1) <= day) year++;
  while (yearStart(year) > day) year--;
  let start = yearStart(year);
  const l = lengths(year);
  let i = 0;
  while (i < 11 && day >= start + l[i]) start += l[i++];
  return bsMonth(year, i);
}

/** The day of its Nepali month: 25 Dec 2026 is the 10th of Poush. */
export const dayOfMonth = (day: number) => day - monthRange(monthOfDay(day))[0] + 1;

/** "10 Poush 2083" */
export const nepaliDate = (day: number) => `${dayOfMonth(day)} ${monthLabel(monthOfDay(day))}`;
