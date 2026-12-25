export interface DebtInput {
  name: string;
  balance: number;
  /** Annual interest rate in percent. */
  apr: number;
  min_payment: number;
}

export type Strategy = "snowball" | "avalanche";

export interface PayoffPlan {
  strategy: Strategy;
  /** Months until every debt is cleared, or null if the payments never get there. */
  months: number | null;
  totalInterest: number;
  /** Debt names in the order they are cleared. */
  order: string[];
}

const MAX_MONTHS = 600;

/**
 * Simulates paying off debts month by month. The whole monthly budget
 * (every minimum plus `extra`) stays constant; money freed by a cleared debt
 * rolls into the next target. Snowball targets the smallest balance first,
 * avalanche the highest interest rate.
 */
export function simulatePayoff(
  debts: DebtInput[],
  extra: number,
  strategy: Strategy,
): PayoffPlan {
  const live = debts
    .filter((d) => d.balance > 0)
    .map((d) => ({ ...d }));
  const budget = live.reduce((s, d) => s + d.min_payment, 0) + Math.max(0, extra);
  const order: string[] = [];
  let interestTotal = 0;
  let month = 0;
  let stuck = false;

  while (live.some((d) => d.balance > 0.005) && month < MAX_MONTHS && !stuck) {
    month++;
    const before = live.reduce((sum, d) => sum + d.balance, 0);
    for (const d of live) {
      if (d.balance <= 0) continue;
      const interest = (d.balance * d.apr) / 100 / 12;
      d.balance += interest;
      interestTotal += interest;
    }
    let pool = budget;
    // Minimums first.
    for (const d of live) {
      if (d.balance <= 0) continue;
      const pay = Math.min(d.min_payment, d.balance, pool);
      d.balance -= pay;
      pool -= pay;
    }
    // Everything left goes to the target debt, then the next.
    const targets = live
      .filter((d) => d.balance > 0.005)
      .sort((a, b) =>
        strategy === "snowball" ? a.balance - b.balance : b.apr - a.apr || a.balance - b.balance,
      );
    for (const d of targets) {
      if (pool <= 0) break;
      const pay = Math.min(d.balance, pool);
      d.balance -= pay;
      pool -= pay;
    }
    for (const d of live) {
      if (d.balance <= 0.005 && !order.includes(d.name)) {
        d.balance = 0;
        order.push(d.name);
      }
    }
    // Payments that do not even cover the interest never finish.
    if (live.reduce((sum, d) => sum + d.balance, 0) >= before - 0.01) stuck = true;
  }

  const done = !live.some((d) => d.balance > 0.005);
  return {
    strategy,
    months: done ? month : null,
    totalInterest: done ? Math.round(interestTotal * 100) / 100 : 0,
    order,
  };
}
