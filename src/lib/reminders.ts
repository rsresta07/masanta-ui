import type { BudgetMonth, RecurringItem } from "../api";
import { formatNPR } from "./format";
import { monthFigures } from "./money";

export type ReminderKind = "bills" | "idle" | "summary";

export interface Reminder {
  /** Stable id so each reminder is shown once. */
  key: string;
  text: string;
}

const DAY = 86_400_000;
export const IDLE_DAYS = 3;
export const BILL_DAYS = 2;

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Bills (expense rules) falling due today or within the next BILL_DAYS days. */
export function billReminders(items: RecurringItem[], today: Date): Reminder[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const out: Reminder[] = [];
  for (const it of items) {
    if (it.kind !== "expense" || !it.next_due) continue;
    const due = new Date(`${it.next_due}T00:00:00`).getTime();
    if (Number.isNaN(due)) continue;
    const inDays = Math.round((due - start) / DAY);
    if (inDays < 0 || inDays > BILL_DAYS) continue;
    const when = inDays === 0 ? "today" : inDays === 1 ? "tomorrow" : `in ${inDays} days`;
    out.push({
      key: `bill:${it.id}:${it.next_due}`,
      text: `${it.name} (${formatNPR(it.amount)}) is due ${when}.`,
    });
  }
  return out;
}

/** A nudge when nothing has been logged for IDLE_DAYS days; at most one per day. */
export function idleReminder(lastEntryAt: number | null, now: Date): Reminder | null {
  if (lastEntryAt === null) return null;
  const days = Math.floor((now.getTime() - lastEntryAt) / DAY);
  if (days < IDLE_DAYS) return null;
  return {
    key: `idle:${isoDay(now)}`,
    text: `You have not logged anything for ${days} days. Add what you spent so the month stays accurate.`,
  };
}

/** A short wrap-up in the last two days of the current month. */
export function monthEndSummary(month: BudgetMonth): Reminder | null {
  if (!month.is_current || month.days_left < 1 || month.days_left > 2) return null;
  const f = monthFigures(month);
  const days = month.days_left === 1 ? "1 day" : `${month.days_left} days`;
  return {
    key: `summary:${month.id}`,
    text: `${month.name} ends in ${days}. Spent ${formatNPR(f.spent)}, saved ${formatNPR(f.saved)}, ${formatNPR(Math.abs(f.left))} ${f.left >= 0 ? "left" : "over"}.`,
  };
}
