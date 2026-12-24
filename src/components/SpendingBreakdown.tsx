"use client";

import { useMemo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import type { CategoryExpense } from "../api";
import { bucketLabel } from "../lib/buckets";
import { formatNPR } from "../lib/format";
import { lookOf } from "../lib/look";
import { splitExpenses } from "../lib/money";
import { CategoryIcon, useLooks } from "./CategoryIcon";

/** Where the month's money went: a ring in the category colors, and the list that explains it. */
export function SpendingBreakdown({ expenses }: { expenses: CategoryExpense[] }) {
  const looks = useLooks();
  const rows = useMemo(
    () =>
      expenses
        .filter((e) => e.amount > 0)
        .map((e) => ({ ...e, color: lookOf(e.category, looks).color }))
        .sort((a, b) => b.amount - a.amount),
    [expenses, looks],
  );
  const { spent, saved } = splitExpenses(expenses);
  const total = spent + saved;
  if (rows.length === 0) return null;

  return (
    <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
      <div className="relative h-56" role="img" aria-label="Share of each category; the list has the figures">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows}
              dataKey="amount"
              nameKey="category"
              innerRadius="68%"
              outerRadius="98%"
              stroke="var(--card)"
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            >
              {rows.map((r) => (
                <Cell key={`${r.bucket}-${r.category}`} fill={r.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xs text-muted-foreground">{saved > 0 ? "Spent and saved" : "Spent"}</span>
          <span className="font-mono text-lg font-bold">{formatNPR(total)}</span>
        </div>
      </div>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={`${r.bucket}-${r.category}`} className="flex items-center gap-3 min-h-14 py-1.5">
            <CategoryIcon name={r.category} />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-medium truncate">{r.category}</span>
              <span className="block text-xs text-muted-foreground">
                {Math.round((r.amount / total) * 100) || "Under 1"}% · {bucketLabel(r.bucket)}
              </span>
            </span>
            <span className="font-mono text-sm font-bold">{formatNPR(r.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
