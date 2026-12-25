/**
 * One definition of the month's money, used by every page.
 *
 * - "Spent" is Fundamentals + Fun Bucket.
 * - "Saved" is Future You: money set aside (it feeds savings goals), never spending.
 * - Lent money left the cash too, and borrowed money came in; neither is spending or income.
 * - So Left = started with + income - spent - saved - lent.
 * - Accounts chosen as savings are not money to spend: what they held is taken out of "started with", and
 *   what went in (or came out, below 0) during the month counts as saved.
 */
export const SAVINGS_BUCKET = "Future You";

export interface HasBucketAmount {
  bucket: string;
  amount: number;
}

export function splitExpenses(expenses: readonly HasBucketAmount[] | undefined): {
  spent: number;
  saved: number;
} {
  let spent = 0;
  let saved = 0;
  for (const e of expenses ?? []) {
    if (e.bucket === SAVINGS_BUCKET) saved += e.amount;
    else spent += e.amount;
  }
  return { spent, saved };
}

/** The lines that are really spending. Money moved to savings or a goal belongs on Goals, not among these. */
export const spendingOnly = <T extends HasBucketAmount>(expenses: readonly T[]): T[] =>
  expenses.filter((e) => e.bucket !== SAVINGS_BUCKET);

export interface MonthMoney {
  starting_balance: number;
  total_net_income: number;
  expenses?: readonly HasBucketAmount[];
  set_aside_start?: number;
  set_aside?: number;
  lent?: number;
}

/** The money to spend a month began with. The stored balance also holds the savings accounts. */
export const startedWith = (m: Pick<MonthMoney, "starting_balance" | "set_aside_start">) =>
  Math.round((m.starting_balance - (m.set_aside_start ?? 0)) * 100) / 100;

export function monthFigures(m: MonthMoney) {
  const { spent, saved: deposits } = splitExpenses(m.expenses);
  const saved = deposits + (m.set_aside ?? 0) - (m.set_aside_start ?? 0);
  const pool = startedWith(m) + m.total_net_income;
  const lent = m.lent ?? 0;
  return { spent, saved, lent, pool, left: pool - spent - saved - lent };
}
