"use client";

import { Card } from "../Card";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getBudgetWorkspace, pickCurrentMonth } from "../../api";
import { formatNPR, parseAmount } from "../../lib/format";
import { projectGoal } from "../../lib/whatif";
import { amountInputClass, inputClass } from "./shared";

function whenText(p: { months: number | null; label: string }): string {
  if (p.months === null) return "never at this rate";
  if (p.months === 0) return "already done";
  return `${p.months} ${p.months === 1 ? "month" : "months"} (${p.label})`;
}

export function WhatIfView() {
  const { data, isLoading } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });
  const month = data ? pickCurrentMonth(data.months) : undefined;
  const [cuts, setCuts] = useState<Record<string, number>>({});
  const [goalName, setGoalName] = useState("");
  const [baseline, setBaseline] = useState<string | null>(null);

  const spending = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const e of month?.expenses ?? []) {
      if (e.bucket === "Future You") continue;
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
    }
    return [...byCategory.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);
  }, [month]);

  const goals = useMemo(
    () => (data?.plan ?? []).filter((g) => g.target_amount > g.collected_total),
    [data],
  );
  const goal = goals.find((g) => g.name === goalName) ?? goals[0];

  const futureSpent = (month?.expenses ?? [])
    .filter((e) => e.bucket === "Future You")
    .reduce((s, e) => s + e.amount, 0);
  const baselineValue = baseline !== null ? Math.max(0, parseAmount(baseline) || 0) : Math.round(futureSpent * 100) / 100;

  const freed = spending.reduce((s, c) => s + (c.amount * (cuts[c.category] ?? 0)) / 100, 0);

  if (isLoading) return <div className="h-48 rounded-md bg-muted animate-pulse" />;
  if (!month) return <p className="text-sm text-muted-foreground">No current month yet.</p>;
  if (spending.length === 0) {
    return <p className="text-sm text-muted-foreground">Add some expenses this month, then try cutting them here.</p>;
  }

  const remaining = goal ? goal.target_amount - goal.collected_total : 0;
  const now = goal ? projectGoal(remaining, baselineValue, month.name) : null;
  const after = goal ? projectGoal(remaining, baselineValue + freed, month.name) : null;

  return (
    <div className="space-y-8">
      <p className="text-sm text-muted-foreground max-w-2xl">
        Drag a category down to see what you would free up each month, and how much sooner a savings
        goal gets done if that money goes into it. Nothing here changes your real budget.
      </p>

      <Card className="space-y-1 divide-y divide-border">
        {spending.map((c) => {
          const cut = cuts[c.category] ?? 0;
          return (
            <div key={c.category} className="py-3 space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={`cut-${c.category}`} className="text-sm font-medium text-foreground truncate">
                  {c.category}
                </label>
                <span className="text-xs font-mono tabular-nums text-muted-foreground">
                  {formatNPR(c.amount)}
                  {cut > 0 && (
                    <span className="text-primary font-medium">
                      {" "}
                      → {formatNPR(c.amount * (1 - cut / 100))}
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id={`cut-${c.category}`}
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={cut}
                  onChange={(e) => setCuts({ ...cuts, [c.category]: Number(e.target.value) })}
                  className="flex-1 h-11 lg:h-6 accent-primary cursor-pointer"
                />
                <span className="w-12 text-right text-xs font-mono tabular-nums text-muted-foreground">
                  -{cut}%
                </span>
              </div>
            </div>
          );
        })}
      </Card>

      <Card className="space-y-3">
        <p className="text-sm text-foreground">
          That frees up{" "}
          <span className="font-mono tabular-nums font-bold text-primary">{formatNPR(freed)}</span> a month
          {freed > 0 && (
            <>
              {" "}
              (<span className="font-mono tabular-nums">{formatNPR(freed * 12)}</span> a year)
            </>
          )}
          .
        </p>

        {goals.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Add a savings goal on the Savings page to see how much sooner it finishes.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Put the money toward</span>
                <select
                  value={goal?.name ?? ""}
                  onChange={(e) => setGoalName(e.target.value)}
                  className={inputClass}
                >
                  {goals.map((g) => (
                    <option key={g.name} value={g.name}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">You put in now, per month</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={baseline ?? String(baselineValue)}
                  onChange={(e) => setBaseline(e.target.value)}
                  className={`${amountInputClass} w-40`}
                />
              </label>
            </div>
            {goal && now && after && (
              <div className="space-y-1 text-sm">
                <p className="text-xs text-muted-foreground">
                  {goal.name}: <span className="amt">{formatNPR(remaining)}</span> still to go.
                </p>
                <p className="text-foreground">
                  Now: <span className="font-medium">{whenText(now)}</span>
                </p>
                <p className="text-foreground">
                  With the cuts: <span className="font-bold text-primary">{whenText(after)}</span>
                  {now.months !== null && after.months !== null && now.months > after.months && (
                    <span className="text-muted-foreground">
                      {" "}
                      · {now.months - after.months} {now.months - after.months === 1 ? "month" : "months"} sooner
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
