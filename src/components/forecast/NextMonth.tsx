"use client";

import { clsx } from "clsx";
import type { BudgetPrediction } from "../../api";
import { formatAbout } from "../../lib/format";
import { festivalNote, trustText } from "../../lib/forecast";
import { Card } from "../Card";
import { EyeButton } from "../EyeButton";
import { MoneyRows } from "./MoneyRows";
import { PredictionBar } from "./PredictionBar";

const Amt = ({ value }: { value: number }) => (
  <span className="font-mono font-bold text-foreground">{formatAbout(value)}</span>
);

/** What next month will likely cost, how sure that is, and what it leaves. */
export function NextMonth({ pred, startsIn, tiled }: {
  pred: BudgetPrediction;
  startsIn: number;
  /** The amount is already in a tile above on phones. */
  tiled: boolean;
}) {
  const total = pred.predicted_total_expense;
  const usual = pred.average_monthly_expense;
  const low = pred.low_total_expense ?? 0;
  const high = Math.max(pred.high_total_expense ?? 0, total);
  const income = pred.predicted_income ?? 0;
  const diff = total - usual;
  const trust = trustText(pred);
  const planned = pred.planned_total ?? 0;
  const festival = festivalNote(pred);

  return (
    <Card aria-labelledby="next-month" className="space-y-4 md:space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="next-month" className="text-sm font-medium text-muted-foreground">
            {pred.next_month}
            <span className={clsx(tiled && "max-md:hidden")}> will likely cost</span>
          </h2>
          {startsIn > 0 && (
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              Starts in {startsIn} {startsIn === 1 ? "day" : "days"}
            </span>
          )}
        </div>
        <div className={clsx("mt-1 flex items-center gap-1", tiled && "max-md:hidden")}>
          <p className="amt text-4xl leading-none lg:text-5xl font-bold tracking-tight">{formatAbout(total)}</p>
          <EyeButton />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {Math.abs(diff) < usual * 0.05 ? (
            "About the same as your usual month."
          ) : (
            <>
              <Amt value={Math.abs(diff)} /> {diff > 0 ? "more" : "less"} than your usual month.
            </>
          )}
          {planned > 0 && (
            <>
              {" "}
              It includes <Amt value={planned} /> you planned.
            </>
          )}
        </p>
        {festival && <p className="amt mt-2 text-sm text-muted-foreground">{festival}</p>}
      </div>

      {high > 0 && (
        <div className="space-y-2">
          <PredictionBar low={low} high={high} likely={total} />
          <p className="text-sm text-muted-foreground">
            Could be anywhere from <Amt value={low} /> to <Amt value={high} />.
          </p>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{trust.label}.</span> {trust.detail}
          </p>
        </div>
      )}

      {income > 0 && (
        <MoneyRows
          rows={[
            { label: "Income", hint: pred.income_steady ? "Same as every month" : "Your usual, it varies", value: income },
            { label: "Likely spending", value: -total },
          ]}
          total={{ label: income >= total ? "Left to save" : "Short by", value: income - total }}
        />
      )}
      {(pred.recommended_budget ?? 0) > 0 && (
        <p className="text-sm text-muted-foreground">
          A sensible budget for {pred.next_month} is <Amt value={pred.recommended_budget} />.
        </p>
      )}
    </Card>
  );
}
