"use client";

import { Tabs } from "../Tabs";
import { Card } from "../Card";
import { SPENDING_BUCKETS } from "../../lib/alerts";
import { bucketLabel } from "../../lib/buckets";
import { SAVINGS_BUCKET } from "../../lib/money";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { clsx } from "clsx";
import { getBudgetWorkspace } from "../../api";
import { formatNPR } from "../../lib/format";
import { summariseYears, yearToCSV, type YearBasis } from "../../lib/year";

const BASES = [
  { key: "fiscal", label: "Fiscal year (Shrawan–Ashadh)" },
  { key: "calendar", label: "Calendar year (Baisakh–Chaitra)" },
] as const;

export function YearView() {
  const { data, isLoading } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });
  // The fiscal year starts with Shrawan, so English months can't be put in one.
  const english = data?.calendar === "english";
  const [picked, setPicked] = useState<YearBasis>("fiscal");
  const basis = english ? "calendar" : picked;
  const [pick, setPick] = useState<number | null>(null);

  const years = useMemo(() => summariseYears(data?.months ?? [], basis), [data, basis]);
  const year = years.find((y) => y.key === pick) ?? years[0];

  if (isLoading) return <div className="h-48 rounded-md bg-muted animate-pulse" />;
  if (!year) return <p className="text-sm text-muted-foreground">No months yet. Add one under This month.</p>;

  const download = () => {
    const blob = new Blob([yearToCSV(year)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `budget-${basis}-year-${year.label.replace("/", "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const incomeBase = year.income > 0 ? year.income : 1;
  const tile = (label: string, value: number, tone = "text-foreground") => (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={clsx("text-xl lg:text-2xl font-mono tabular-nums font-bold mt-1", tone)}>
        {formatNPR(value)}
      </p>
    </div>
  );

  return (
    <div className="space-y-4">
      {!english && (
        <Tabs
          label="Which year"
          tabs={BASES}
          value={basis}
          onChange={(b) => {
            setPicked(b);
            setPick(null);
          }}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={year.key}
          onChange={(e) => setPick(Number(e.target.value))}
          aria-label="Year"
          className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
        >
          {years.map((y) => (
            <option key={y.key} value={y.key}>
              {y.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={download}
          className="flex items-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
        >
          <Download className="size-4" />
          <span>Download CSV</span>
        </button>
      </div>

      <Card className="grid grid-cols-2 lg:grid-cols-5 gap-6">
        <div>
          <p className="text-xs text-muted-foreground">Months</p>
          <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold mt-1">{year.rows.length}</p>
        </div>
        {tile("Income", year.income, "text-primary")}
        {tile("Spent", year.spent)}
        {tile("Saved", year.saved, "text-primary")}
        {tile("Left over", year.left, year.left >= 0 ? "text-primary" : "text-destructive")}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-base font-bold text-foreground">Month by month</h2>
        <div className="divide-y divide-border text-sm">
          {year.rows.map((r) => (
            <div key={r.name} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2.5">
              <span className="font-medium text-foreground">{r.name}</span>
              <span className="flex gap-5 font-mono tabular-nums text-xs">
                <span className="text-primary">{formatNPR(r.income)}</span>
                <span className="text-foreground">{formatNPR(r.spent)}</span>
                <span className="text-primary">{formatNPR(r.saved)}</span>
                <span className={r.left >= 0 ? "text-foreground" : "text-destructive"}>{formatNPR(r.left)}</span>
              </span>
            </div>
          ))}
          <p className="pt-2 text-xs text-muted-foreground">Columns: income, spent, saved, left.</p>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-base font-bold text-foreground">Where it went</h2>
        <div className="space-y-2">
          {SPENDING_BUCKETS.map((b) => {
            const amount = year.byBucket[b] ?? 0;
            return (
              <div key={b} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-foreground">{bucketLabel(b)}</span>
                  <span className="font-mono tabular-nums text-xs text-muted-foreground">
                    {formatNPR(amount)} · {Math.round((amount / incomeBase) * 100)}% of income
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${Math.min(100, (amount / incomeBase) * 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-3">
          <h2 className="text-base font-bold text-foreground">Biggest spending</h2>
          <div className="divide-y divide-border text-sm">
            {year.topCategories.filter((c) => c.bucket !== SAVINGS_BUCKET).slice(0, 10).map((c) => (
              <div key={`${c.bucket}-${c.category}`} className="flex items-center justify-between py-2">
                <span className="min-w-0 truncate text-foreground">
                  {c.category} <span className="text-xs text-muted-foreground">{bucketLabel(c.bucket)}</span>
                </span>
                <span className="font-mono tabular-nums text-xs">{formatNPR(c.total)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <h2 className="text-base font-bold text-foreground">Income sources</h2>
          <div className="divide-y divide-border text-sm">
            {year.incomeSources.length === 0 ? (
              <p className="text-muted-foreground py-2">No income recorded.</p>
            ) : (
              year.incomeSources.map((s) => (
                <div key={s.source} className="flex items-center justify-between py-2">
                  <span className="text-foreground">{s.source}</span>
                  <span className="font-mono tabular-nums text-xs text-primary">{formatNPR(s.total)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </Card>

      <p className="text-xs text-muted-foreground">
        Totals come from your month sheets; carry-over is not counted as income. They help you prepare a
        return but are not tax advice, so check them against your own records.
      </p>
    </div>
  );
}
