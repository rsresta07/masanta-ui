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
