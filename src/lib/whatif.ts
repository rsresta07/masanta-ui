import { BS_MONTH_NAMES } from "./format";

export interface GoalProjection {
  /** Months to finish at the given monthly amount; null if it never finishes. */
  months: number | null;
  /** e.g. "Magh 2084" */
  label: string;
}

/** Adds `months` to a Nepali month label such as "Mangsir 2083". */
export function addMonthsToLabel(label: string, months: number): string {
  const [name, yearText] = label.split(" ");
  const idx = BS_MONTH_NAMES.findIndex((m) => m.toLowerCase() === (name ?? "").toLowerCase());
  const year = Number(yearText);
  if (idx < 0 || !Number.isFinite(year)) return "";
  const total = idx + months;
  return `${BS_MONTH_NAMES[((total % 12) + 12) % 12]} ${year + Math.floor(total / 12)}`;
}

/** How long a savings goal takes at `perMonth`, counted from the current Nepali month. */
export function projectGoal(
  remaining: number,
  perMonth: number,
  currentLabel: string,
): GoalProjection {
  if (remaining <= 0) return { months: 0, label: currentLabel };
  if (!(perMonth > 0)) return { months: null, label: "" };
  const months = Math.ceil(remaining / perMonth);
  return { months, label: addMonthsToLabel(currentLabel, months) };
}
