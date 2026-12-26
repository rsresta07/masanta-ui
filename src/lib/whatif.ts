import { monthLabel, parseLabel } from "./bs";

export interface GoalProjection {
  /** Months to finish at the given monthly amount; null if it never finishes. */
  months: number | null;
  /** e.g. "Magh 2084" */
  label: string;
}

/** Adds `months` to a month label such as "Mangsir 2083" or "December 2026", in its own calendar. */
export function addMonthsToLabel(label: string, months: number): string {
  const m = parseLabel(label);
  return m ? monthLabel(m.month + months, m.calendar) : "";
}

/** How long a savings goal takes at `perMonth`, counted from the current month. */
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

export interface GoalOutlook {
  remaining: number;
  /** Months to finish at the recent pace (null: no pace, so never). */
  months: number | null;
  finishLabel: string;
  /** Deposit needed each month to reach the target date (null without a date). */
  neededPerMonth: number | null;
  monthsToDate: number | null;
  /** Pace is at least what the date needs; null without a date or a pace. */
  onTrack: boolean | null;
}

/** Whole months from `from` to `to` (at least 1 while the date is still ahead). */
export function monthsUntil(to: Date, from: Date): number {
  const days = (to.getTime() - from.getTime()) / 86_400_000;
  return days <= 0 ? 0 : Math.max(1, Math.ceil(days / 30.44));
}

export function goalOutlook(
  goal: { target_amount: number; collected_total: number; target_date?: string; monthly_pace?: number },
  currentLabel: string,
  today: Date = new Date(),
): GoalOutlook {
  const remaining = Math.max(0, goal.target_amount - goal.collected_total);
  const pace = goal.monthly_pace ?? 0;
  const proj = projectGoal(remaining, pace, currentLabel);
  let neededPerMonth: number | null = null;
  let monthsToDate: number | null = null;
  if (goal.target_date && remaining > 0) {
    const to = new Date(`${goal.target_date}T00:00:00`);
    if (!Number.isNaN(to.getTime())) {
      monthsToDate = monthsUntil(to, today);
      neededPerMonth = monthsToDate > 0 ? Math.ceil((remaining / monthsToDate) * 100) / 100 : remaining;
    }
  }
  const onTrack =
    neededPerMonth === null ? null : pace > 0 ? pace >= neededPerMonth - 0.5 : false;
  return {
    remaining,
    months: proj.months,
    finishLabel: proj.label,
    neededPerMonth,
    monthsToDate,
    onTrack,
  };
}

/** The account a goal's money comes out of when it goes back to `account`: that one if it holds some, else the one holding most. */
export function goalMoneyFrom(goal: { places?: { account: string; amount: number }[] }, account: string, accounts: { account: string }[]): string {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const places = goal.places ?? [];
  if (places.some((p) => same(p.account, account))) return account;
  for (const p of places) {
    const found = accounts.find((a) => same(a.account, p.account));
    if (found) return found.account;
  }
  return account;
}
