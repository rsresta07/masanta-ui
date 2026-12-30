"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { clsx } from "clsx";
import type { BudgetMonth, Outlook } from "../api";
import { formatDateRange, formatNPR } from "../lib/format";
import { monthFigures, startedWith } from "../lib/money";
import { Card } from "./Card";
import { DailySpend } from "./DailySpend";

/** The month at a glance: how much of the budget is left, against how much of the month is left. */
export function BudgetCard({ month, outlook }: { month: BudgetMonth; outlook?: Outlook | null }) {
  const { spent, saved, pool, left } = monthFigures(month);
  // Without a budget the money of the month is the ceiling.
  const limit = month.budget > 0 ? month.budget : Math.max(0, pool - saved);
  const remaining = limit - spent;
  const used = limit > 0 ? (spent / limit) * 100 : 0;
  const passed = month.is_current ? ((month.days - month.days_left + 1) / month.days) * 100 : 0;
  const over = remaining < 0;

  return (
    <Card aria-label={`Budget for ${month.name}`} className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">{month.name}</h2>
          <p className="text-xs text-muted-foreground">{formatDateRange(month.start_date, month.end_date)}</p>
        </div>
        <Link href={`/workbook/edit?month=${encodeURIComponent(month.id)}`} className="flex shrink-0 items-center gap-2 h-11 lg:h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition">
          <Pencil className="size-4" />
          Edit
        </Link>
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

      {month.is_current && outlook ? <DailySpend outlook={outlook} left={left} /> : null}
    </Card>
  );
}

/** What the month started with, came in and went out, down to what is left. */
export function MonthSum({ month }: { month: BudgetMonth }) {
  const { spent, saved, lent, left } = monthFigures(month);
  const rows = [
    { label: "Started with", sign: "", value: startedWith(month) },
    { label: "Income", sign: "+", value: month.total_net_income },
    { label: "Spent", sign: "−", value: spent },
    saved < 0 ? { label: "Taken from savings", sign: "+", value: -saved } : { label: "Moved to savings", sign: "−", value: saved },
    ...(lent === 0 ? [] : [lent > 0 ? { label: "Lent out", sign: "−", value: lent } : { label: "Borrowed or given back", sign: "+", value: -lent }]),
  ];
  return (
    <dl className="space-y-2 text-sm">
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline justify-between gap-3">
          <dt className="text-muted-foreground">{r.label}</dt>
          <dd className="font-mono tabular-nums">{r.sign && <span className="text-muted-foreground">{r.sign} </span>}{formatNPR(r.value)}</dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2 font-bold">
        <dt>Money left</dt>
        <dd className="font-mono tabular-nums">{formatNPR(left)}</dd>
      </div>
    </dl>
  );
}
