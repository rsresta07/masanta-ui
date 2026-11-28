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
