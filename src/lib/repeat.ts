import type { RecurringItem, RepeatUnit } from "../api";

export const REPEAT_UNITS: { key: RepeatUnit; label: string }[] = [
  { key: "day", label: "Days" },
  { key: "week", label: "Weeks" },
  { key: "month", label: "Months" },
  { key: "year", label: "Years" },
];

const NAMES = { weekly: "Weekly", monthly: "Monthly", quarterly: "Every 3 months", yearly: "Yearly" };

/** How often a rule comes back, for lists: "Monthly", "Every 2 weeks". */
export const repeatLabel = (r: Pick<RecurringItem, "frequency" | "every" | "unit">): string =>
  r.frequency !== "custom" ? (NAMES[r.frequency] ?? "Monthly") : r.every === 1 ? `Every ${r.unit}` : `Every ${r.every} ${r.unit}s`;
