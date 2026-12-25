"use client";

import { clsx } from "clsx";
import type { BudgetMonth, Outlook } from "../api";
import { formatDateRange, formatNPR } from "../lib/format";
import { monthFigures, startedWith } from "../lib/money";
import { Card } from "./Card";

/** The month at a glance: how much of the budget is left, against how much of the month is left. */
export function BudgetCard({ month, outlook }: { month: BudgetMonth; outlook?: Outlook | null }) {
  const { spent, saved, lent, pool, left } = monthFigures(month);
  // Without a budget the money of the month is the ceiling.
  const limit = month.budget > 0 ? month.budget : Math.max(0, pool - saved);
  const remaining = limit - spent;
  const used = limit > 0 ? (spent / limit) * 100 : 0;
  const passed = month.is_current ? ((month.days - month.days_left + 1) / month.days) * 100 : 0;
  const over = remaining < 0;

  return (
    <Card aria-label={`Budget for ${month.name}`} className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold">{month.name}</h2>
        <p className="text-xs text-muted-foreground">{formatDateRange(month.start_date, month.end_date)}</p>
      </div>
      <p>
        <span className={clsx("amt text-4xl font-bold tracking-tight", over ? "text-destructive" : "text-foreground")}>
          {formatNPR(Math.abs(remaining))}
        </span>{" "}
        <span className="text-sm text-muted-foreground">
          {over ? "over" : "left of"} <span className="amt">{formatNPR(limit)}</span>
          {month.budget > 0 ? "" : " you have"}
        </span>
      </p>

      <div className="space-y-1.5">
        {month.is_current && (
          <div className="relative h-5 text-[11px] font-medium text-muted-foreground" aria-hidden>
            <span className="absolute -translate-x-1/2 rounded-full bg-muted px-2 py-0.5" style={{ left: `${Math.min(92, Math.max(8, passed))}%` }}>
              Today
            </span>
          </div>
        )}
        <div
          role="img"
          aria-label={`${Math.round(used)}% of the budget used${month.is_current ? `, ${Math.round(passed)}% of the month gone` : ""}`}
          className="relative h-6 rounded-full bg-muted overflow-hidden"
        >
          <div
            className={clsx("h-full rounded-full transition-all", over ? "bg-destructive" : "bg-primary")}
            style={{ width: `${Math.min(100, Math.max(used > 0 ? 3 : 0, used))}%` }}
          />
          {month.is_current && <div className="absolute inset-y-0 w-0.5 bg-foreground/70" style={{ left: `${passed}%` }} />}
        </div>
      </div>

      {month.is_current && outlook ? (
        <p className="text-sm text-center">
          {outlook.safe_to_spend > 0 ? (
            <>
              You can spend <span className="font-mono font-bold">{formatNPR(Math.floor(outlook.safe_per_day))}</span> a day for{" "}
              {month.days_left} more {month.days_left === 1 ? "day" : "days"}
            </>
          ) : (
            "Nothing is left to spend right now"
          )}
        </p>
      ) : null}

      <dl className={clsx("grid grid-cols-2 gap-x-4 gap-y-3 pt-4 border-t border-border", lent === 0 ? "sm:grid-cols-5" : "sm:grid-cols-3 xl:grid-cols-6")}>
        {[
          { label: "Started with", value: startedWith(month) },
          { label: "Income", value: month.total_net_income, tone: "text-primary" },
          { label: "Spent", value: spent },
          saved < 0 ? { label: "Taken from savings", value: -saved } : { label: "Saved", value: saved },
          ...(lent === 0 ? [] : [lent > 0 ? { label: "Lent out", value: lent } : { label: "Borrowed or given back", value: -lent }]),
          { label: "Money left", value: left, tone: left < 0 ? "text-destructive" : "text-primary" },
        ].map((f) => (
          <div key={f.label}>
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd className={clsx("font-mono text-sm font-bold mt-0.5", f.tone)}>{formatNPR(f.value)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
