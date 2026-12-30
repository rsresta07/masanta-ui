"use client";

import Link from "next/link";
import { clsx } from "clsx";
import type { BudgetPrediction, Outlook } from "../../api";
import { formatNPR } from "../../lib/format";
import { categoryReason } from "../../lib/forecast";
import { lookOf } from "../../lib/look";
import { SAVINGS_BUCKET } from "../../lib/money";
import { Card } from "../Card";
import type { MonthView } from "../../lib/monthView";
import { CategoryIcon, useLooks } from "../CategoryIcon";

const FIRST = 5;

interface Row {
  category: string;
  bucket: string;
  likely: number;
  spent: number;
  text: string;
}

/** Which categories make up a prediction, biggest first, for this month or the next. */
export function CategoryForecast({ pred, outlook, view, onView, tiled = false, full = false }: {
  pred?: BudgetPrediction;
  outlook?: Outlook | null;
  view: MonthView;
  onView: (v: MonthView) => void;
  /** On phones the tiles at the top already pick the month. */
  tiled?: boolean;
  /** All of them, on a page that already has the title. */
  full?: boolean;
}) {
  const looks = useLooks();
  const now: Row[] = (outlook?.categories ?? [])
    .filter((c) => c.bucket !== SAVINGS_BUCKET && c.projected >= 1)
    .map((c) => ({
      category: c.category,
      bucket: c.bucket,
      likely: c.projected,
      spent: c.spent,
      text: c.spent > 0 ? `${formatNPR(c.spent)} so far` : "Nothing yet",
    }));
  const next: Row[] = (pred?.category_predictions ?? [])
    .filter((c) => c.bucket !== SAVINGS_BUCKET && c.predicted_amount >= 1)
    .map((c) => ({
      category: c.category,
      bucket: c.bucket,
      likely: c.predicted_amount,
      spent: 0,
      text:
        categoryReason(c) + (c.confidence === "low" && !c.planned && (c.high ?? 0) > 0 ? ` · varies, up to ${formatNPR(c.high ?? 0)}` : ""),
    }))
    .sort((a, b) => b.likely - a.likely);
  const tabs: { key: MonthView; label: string; rows: Row[] }[] = [
    { key: "now", label: "This month", rows: now },
    { key: "next", label: "Next month", rows: next },
  ];
  const shownTabs = tabs.filter((t) => t.rows.length > 0);
  const active = shownTabs.find((t) => t.key === view) ?? shownTabs[0];
  if (!active) return null;

  const { rows } = active;
  const top = Math.max(...rows.map((r) => r.likely));
  const saving = (pred?.category_predictions ?? []).filter((c) => c.bucket === SAVINGS_BUCKET && c.predicted_amount >= 1);

  return (
    <Card aria-labelledby="where" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="where" className={clsx("text-base font-bold", full && "sr-only")}>
          Where it will likely go
        </h2>
        {shownTabs.length > 1 && (
          <div role="group" aria-label="Month" className={clsx("flex gap-1 p-1 rounded-full bg-muted", tiled && "max-md:hidden")}>
            {shownTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={active.key === t.key}
                onClick={() => onView(t.key)}
                className={clsx(
                  "h-9 px-3.5 rounded-full text-sm font-medium transition cursor-pointer",
                  active.key === t.key ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul className="space-y-4">
        {(full ? rows : rows.slice(0, FIRST)).map((r) => {
          const { color } = lookOf(r.category, looks);
          const width = (v: number) => `${Math.min(100, Math.max(v > 0 ? 2 : 0, (v / top) * 100))}%`;
          return (
            <li key={`${r.bucket}-${r.category}`} className="flex items-center gap-3">
              <CategoryIcon name={r.category} />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{r.category}</span>
                  <span className="font-mono font-bold shrink-0">{formatNPR(r.likely)}</span>
                </div>
                <div className="relative h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className={clsx("absolute inset-y-0 left-0 rounded-full", active.key === "now" && "opacity-40")}
                    style={{ width: width(r.likely), backgroundColor: color }}
                  />
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: width(r.spent), backgroundColor: color }} />
                </div>
                <p className="amt text-xs text-muted-foreground">{r.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {!full && rows.length > FIRST && (
        <Link
          href="/forecast"
          className="inline-flex items-center h-11 lg:h-10 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
        >
          See more
        </Link>
      )}
      {active.key === "next" && saving.length > 0 && (
        <p className="text-sm text-muted-foreground">
          You also usually set aside{" "}
          <span className="font-mono font-bold text-foreground">{formatNPR(pred?.predicted_savings ?? 0)}</span> a month for{" "}
          {saving.map((c) => c.category).join(", ")}. That is saving, so it is not counted as spending.
        </p>
      )}
    </Card>
  );
}
