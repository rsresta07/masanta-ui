import { amountsHidden, MASK } from "./privacy";

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const BS_MONTH_NAMES = [
  "Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin",
  "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra",
];

export function formatNPR(amount: number): string {
  if (amountsHidden()) return `NPR ${MASK}`;
  const safe = Number.isFinite(amount) ? amount : 0;
  return `NPR ${Math.round(safe).toLocaleString("en-US")}`;
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return "";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  const day = parsed.getUTCDate();
  const month = MONTH_SHORT[parsed.getUTCMonth()];
  const year = parsed.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateRange(start: string, end: string): string {
  if (!start || !end) return "";
  return `${formatShortDate(start)} → ${formatShortDate(end)}`;
}

/** Days remaining in a Nepali month, worded for people. */
export function formatDaysLeft(daysLeft: number, days: number): string {
  if (daysLeft <= 0) return `${days}-day month · ended`;
  if (daysLeft === 1) return `${days}-day month · last day`;
  return `${days}-day month · ${daysLeft} days left`;
}

/** Parses a typed amount; empty or invalid input becomes NaN so callers can reject it. */
export function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[,\s]/g, "");
  if (cleaned === "") return NaN;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : NaN;
}

/** A forecast is not exact to the rupee, so it is shown rounded (to 100, or to 10 when small). */
export function formatAbout(amount: number): string {
  const step = Math.abs(amount) >= 1000 ? 100 : 10;
  return formatNPR(Math.round(amount / step) * step);
}

export function formatCompact(v: number): string {
  if (amountsHidden()) return MASK;
  if (Math.abs(v) >= 1_000_000) return `${Math.round(v / 100_000) / 10}M`;
  return Math.abs(v) >= 1000 ? `${Math.round(v / 100) / 10}k` : `${Math.round(v)}`;
}

/** Today as YYYY-MM-DD where the person is (toISOString would still say yesterday before 5:45 in Nepal). */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "Today", "Yesterday" or "Mon, 21 Dec" for a YYYY-MM-DD date. */
export function formatDay(date: string): string {
  const today = todayISO();
  if (date === today) return "Today";
  const days = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
  if (days === 1) return "Yesterday";
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  const year = date.slice(0, 4) === today.slice(0, 4) ? "" : ` ${d.getFullYear()}`;
  return `${d.toLocaleDateString("en-US", { weekday: "short" })}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}${year}`;
}
