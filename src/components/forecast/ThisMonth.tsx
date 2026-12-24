"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronRight, CircleDashed } from "lucide-react";
import { clsx } from "clsx";
import type { BudgetMonth, Outlook } from "../../api";
import { formatAbout, formatNPR } from "../../lib/format";
import { outlookText } from "../../lib/forecast";
import { Card } from "../Card";
import { EyeButton } from "../EyeButton";
import { MoneyRows, type MoneyRow } from "./MoneyRows";
import { PredictionBar } from "./PredictionBar";

const TONE = {
  good: { icon: CheckCircle2, color: "text-primary" },
  warn: { icon: AlertTriangle, color: "text-warning" },
  bad: { icon: AlertTriangle, color: "text-destructive" },
  muted: { icon: CircleDashed, color: "text-muted-foreground" },
} as const;

/** The current month's prediction: what it will have cost by its last day, and what stays. */
export function ThisMonth({ outlook: o, month, steadyIncome, tiled }: {
  outlook: Outlook;
  month: BudgetMonth;
  steadyIncome: boolean;
  /** The amount is already in a tile above on phones. */
  tiled: boolean;
}) {
  const text = outlookText(o);
  const planned = o.planned ?? 0;
  const { icon: Icon, color } = TONE[text.tone];
  const guessing = o.status === "unknown" && o.projected <= o.spent;
  const rows: MoneyRow[] = [
    { label: "You started with", value: month.starting_balance },
    {
      label: "Income",
      hint: o.income_to_come > 0 ? (steadyIncome ? "Your usual pay, not added yet" : "Usual income, not added yet") : undefined,
      value: o.income + o.income_to_come,
    },
    { label: guessing ? "Spent so far" : "Likely spending", value: -o.projected },
  ];
  if (o.saved > 0) rows.push({ label: "Put into savings", value: -o.saved });

  return (
    <Card aria-labelledby="this-month" className="space-y-4 md:space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="this-month" className="text-sm font-medium text-muted-foreground">
            {guessing ? (
              `Spent in ${o.month}`
            ) : tiled ? (
              <>
                {o.month}
                <span className="max-md:hidden"> will likely cost</span>
              </>
            ) : (
              `${o.month} will likely cost`
            )}
          </h2>
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {o.days_left <= 1 ? "Last day" : `${o.days_left} days left`}
          </span>
        </div>
        <div className={clsx("mt-1 flex items-center gap-1", tiled && "max-md:hidden")}>
          <p className="amt text-4xl leading-none lg:text-5xl font-bold tracking-tight">{formatAbout(o.projected)}</p>
          <EyeButton />
        </div>
        <p className="mt-3 flex items-start gap-2 text-sm font-medium">
          <Icon className={clsx("size-4 mt-0.5 shrink-0", color)} />
          <span className="amt">{text.headline}</span>
        </p>
        {o.festival && (
          <p className="mt-2 text-sm text-muted-foreground">{o.festival} falls in this month. Plan the extra costs below so they are counted.</p>
        )}
      </div>

      <div className="space-y-2">
        <PredictionBar low={o.low} high={o.high} likely={o.projected} spent={o.spent} limit={o.budget} />
        <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-primary" />
            <span className="amt">{formatNPR(o.spent)} spent so far</span>
          </span>
          {o.budget > 0 && (
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-0.5 bg-foreground" />
              <span className="amt">{formatNPR(o.budget)} budget</span>
            </span>
          )}
        </p>
      </div>

      <div className="rounded-xl bg-primary/10 px-4 py-3">
        <p className="text-sm">
          {o.safe_to_spend > 0 ? (
            <>
              You can spend <span className="amt text-lg font-bold">{formatNPR(Math.floor(o.safe_per_day))}</span> a day
            </>
          ) : o.income_to_come > 0 ? (
            "Hold off spending until your pay comes in"
          ) : (
            "Nothing is left to spend this month"
          )}
        </p>
        {(o.kept_back > 0 || planned > 0) && o.safe_to_spend > 0 && (
          <p className="amt text-xs text-muted-foreground mt-0.5">
            After keeping{" "}
            {[o.kept_back > 0 && `${formatNPR(o.kept_back)} for savings`, planned > 0 && `${formatNPR(planned)} for planned costs`]
              .filter(Boolean)
              .join(" and ")}
            .
          </p>
        )}
      </div>

      <MoneyRows
        rows={rows}
        total={{
          label: guessing ? "Left now" : "Left when the month ends",
          value: month.starting_balance + o.income + o.income_to_come - o.projected - o.saved,
        }}
      />
      <Link href="/workbook" className="flex items-center justify-between min-h-11 -mb-2 text-sm font-medium text-primary hover:opacity-80">
        See the budget
        <ChevronRight className="size-4" />
      </Link>
    </Card>
  );
}
