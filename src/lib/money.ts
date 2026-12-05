/**
 * One definition of the month's money, used by every page.
 *
 * - "Spent" is Fundamentals + Fun Bucket.
 * - "Saved" is Future You: money set aside (it feeds savings goals), never spending.
 * - Both leave the month's cash, so Left = carry-over + income - spent - saved.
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

export function monthFigures(m: {
  starting_balance: number;
  total_net_income: number;
  expenses?: readonly HasBucketAmount[];
}) {
  const { spent, saved } = splitExpenses(m.expenses);
  const pool = m.starting_balance + m.total_net_income;
  return { spent, saved, pool, left: pool - spent - saved };
}
