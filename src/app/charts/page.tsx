"use client";

import { Tabs } from "../../components/Tabs";
import { Card } from "../../components/Card";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "../../components/AppShell";
import { axisTick, ChartTooltip, shortMonth } from "../../components/ChartTooltip";
import { errorMessage, getBudgetWorkspace, pickCurrentMonth } from "../../api";
import { BUCKET_ORDER, bucketLabel } from "../../lib/buckets";
import { formatCompact, formatNPR } from "../../lib/format";
import { SAVINGS_BUCKET, splitExpenses } from "../../lib/money";

type Row = { month: string } & Record<string, string | number>;
interface Series {
  key: string;
  color: string;
}

const FLOW: Series[] = [
  { key: "Income", color: "var(--chart-1)" },
  { key: "Spent", color: "var(--chart-2)" },
  { key: "Saved", color: "var(--chart-3)" },
];
const TYPES: Series[] = [
  { key: "Needs", color: "var(--chart-1)" },
  { key: "Wants", color: "var(--chart-2)" },
  { key: "Savings", color: "var(--chart-3)" },
];
const SPANS = [6, 12, 24] as const;

function MonthChart({
  title,
  note,
  rows,
  series,
  stacked,
}: {
  title: string;
  note: string;
  rows: Row[];
  series: Series[];
  stacked?: boolean;
}) {
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-base font-bold">{title}</h2>
        <p className="text-sm text-muted-foreground mt-0.5">{note}</p>
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
            {s.key}
          </span>
        ))}
      </div>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barGap={2} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="month" tickFormatter={shortMonth} tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis width={36} tickFormatter={formatCompact} tick={axisTick} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)" }} />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                fill={s.color}
                maxBarSize={24}
                stackId={stacked ? "all" : undefined}
                stroke={stacked ? "var(--card)" : undefined}
                strokeWidth={stacked ? 1 : 0}
                radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground py-1">See the numbers</summary>
        <table className="w-full mt-2">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="text-left font-normal py-1.5">Month</th>
              {series.map((s) => (
                <th key={s.key} className="text-right font-normal">
                  {s.key}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.month}>
                <td className="py-2 pr-2">{r.month}</td>
                {series.map((s) => (
                  <td key={s.key} className="text-right font-mono">
                    {formatNPR(Number(r[s.key]))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}

export default function InsightsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });
  const months = useMemo(() => data?.months ?? [], [data]);
  const [span, setSpan] = useState<(typeof SPANS)[number]>(6);
  const [monthId, setMonthId] = useState("");
  const month = months.find((m) => m.id === monthId) ?? pickCurrentMonth(months);

  const { flow, types } = useMemo(() => {
    const shown = months.slice(0, span).reverse();
    return {
      flow: shown.map((m): Row => {
        const { spent, saved } = splitExpenses(m.expenses);
        return { month: m.name, Income: m.total_net_income, Spent: spent, Saved: saved };
      }),
      types: shown.map((m) => {
        const row: Row = { month: m.name };
        for (const b of BUCKET_ORDER) {
          row[bucketLabel(b)] = m.expenses.filter((e) => e.bucket === b).reduce((s, e) => s + e.amount, 0);
        }
        return row;
      }),
    };
  }, [months, span]);

  const categories = (month?.expenses ?? [])
    .filter((e) => e.bucket !== SAVINGS_BUCKET && e.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const total = categories.reduce((s, c) => s + c.amount, 0);

  return (
    <AppShell title="Insights" subtitle="Where your money comes from and goes">
      {isLoading ? (
        <div className="h-64 rounded-md bg-muted animate-pulse" />
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(error, "Could not load your months.")}
        </p>
      ) : (
        <div className="space-y-4">
          <Tabs label="How far back" tabs={SPANS.map((s) => ({ key: s, label: `${s} months` }))} value={span} onChange={setSpan} />
          <div className="grid gap-4 lg:grid-cols-2">
            <MonthChart
              title="Money in and out"
              note="When spent is shorter than income, you had money over."
              rows={flow}
              series={FLOW}
            />
            <MonthChart
              title="Needs, wants and savings"
              note="What each month's money was used for."
              rows={types}
              series={TYPES}
              stacked
            />
          </div>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Where it went</h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  <span className="amt">{formatNPR(total)}</span> spent in {month?.name ?? "this month"}
                </p>
              </div>
              <select
                aria-label="Month"
                value={month?.id ?? ""}
                onChange={(e) => setMonthId(e.target.value)}
                className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
              >
                {months.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            {categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing spent in this month yet.</p>
            ) : (
              <ul className="grid lg:grid-cols-2 gap-x-14">
                {categories.map((c) => (
                  <li key={`${c.bucket}-${c.category}`} className="py-2.5 space-y-1.5 border-b border-border">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{c.category}</span>
                      <span className="shrink-0">
                        <span className="text-xs text-muted-foreground mr-3">{Math.round((c.amount / total) * 100)}%</span>
                        <span className="font-mono font-medium">{formatNPR(c.amount)}</span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max(1, (c.amount / categories[0].amount) * 100)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
