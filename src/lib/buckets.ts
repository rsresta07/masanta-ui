import type { BudgetMonth } from "../api";
import { startedWith } from "./money";

export const BUCKET_ORDER = ["Fundamentals", "Fun Bucket", "Future You"] as const;

const BUCKET_LABELS: Record<string, string> = {
  Fundamentals: "Needs",
  "Fun Bucket": "Wants",
  "Future You": "Savings",
};

/** The plain word shown for a bucket. The stored names stay as they are in the API and workbook. */
export function bucketLabel(bucket: string): string {
  return BUCKET_LABELS[bucket] ?? bucket;
}

export interface BucketTarget {
  bucket: string;
  /** The percentage you set for the bucket. */
  pct: number;
  /** Future You is a share of all the money; the others split the spending budget. */
  basis: "income" | "budget";
  /** The bucket's share of its basis, in percent (Future You: pct; the others: 50 for 30/30). */
  share: number;
  /** Rupees the bucket should get. */
  target: number;
}

type MonthLike = Pick<
  BudgetMonth,
  | "starting_balance"
  | "total_net_income"
  | "budget"
  | "goal_fundamentals_pct"
  | "goal_fun_pct"
  | "goal_future_pct"
> & { set_aside_start?: number };

/** Everything available to the month: carried-over money to spend plus income. */
export function moneyPool(m: Pick<MonthLike, "starting_balance" | "total_net_income" | "set_aside_start">): number {
  return startedWith(m) + m.total_net_income;
}

/**
 * The bucket rule: Future You takes its percentage of all the money (income plus
 * carry-over). Fundamentals and Fun split the spending budget in the ratio of their
 * percentages, so 30 / 30 means half the budget each.
 */
export function bucketTargets(m: MonthLike): BucketTarget[] {
  const pcts: Record<string, number> = {
    Fundamentals: m.goal_fundamentals_pct,
    "Fun Bucket": m.goal_fun_pct,
    "Future You": m.goal_future_pct,
  };
  const spendSum = pcts.Fundamentals + pcts["Fun Bucket"];
  return BUCKET_ORDER.map((bucket) => {
    const pct = pcts[bucket];
    if (bucket === "Future You") {
      return { bucket, pct, basis: "income" as const, share: pct, target: (moneyPool(m) * pct) / 100 };
    }
    const share = spendSum > 0 ? (pct / spendSum) * 100 : 0;
    return { bucket, pct, basis: "budget" as const, share, target: (m.budget * share) / 100 };
  });
}

/**
 * A budget that follows the bucket rule: the share of all the money (income + carry-over)
 * that is not set aside for Future You. Rounded to the nearest 100.
 */
export function suggestBudget(m: MonthLike & { total_net_income: number }): number {
  const spendPct = m.goal_fundamentals_pct + m.goal_fun_pct;
  return Math.round((moneyPool(m) * spendPct) / 100 / 100) * 100;
}
