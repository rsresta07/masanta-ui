"use client";

import { clsx } from "clsx";
import { EyeButton } from "../EyeButton";
import { formatNPR } from "../../lib/format";
import type { MonthView } from "../../lib/monthView";


/** Phones only: both predictions side by side; tapping one picks the month shown below. */
export function MonthTiles({
  view,
  onPick,
  now,
  next,
}: {
  view: MonthView;
  onPick: (v: MonthView) => void;
  now: { name: string; amount: number };
  next: { name: string; amount: number };
}) {
  const tiles = [
    { key: "now" as const, label: "This month", ...now },
    { key: "next" as const, label: "Next month", ...next },
  ];
  return (
    <section aria-label="Likely spending" className="md:hidden space-y-2">
      <div className="flex items-center justify-between -my-1.5 pl-1">
        <h2 className="text-sm font-medium text-muted-foreground">You&apos;ll likely spend</h2>
        <EyeButton />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {tiles.map((t) => {
          const on = t.key === view;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(t.key)}
              className={clsx(
                "min-w-0 rounded-2xl px-4 py-3.5 text-left transition cursor-pointer active:scale-[0.98]",
                on ? "bg-primary text-primary-foreground" : "bg-card text-card-foreground",
              )}
            >
              <span className={clsx("block text-xs", on ? "opacity-85" : "text-muted-foreground")}>{t.label}</span>
              <span className="block font-mono font-bold tracking-tight whitespace-nowrap text-[clamp(0.95rem,4.7vw,1.5rem)] leading-tight mt-1">
                {formatNPR(t.amount)}
              </span>
              <span className={clsx("block text-xs mt-1 truncate", on ? "opacity-85" : "text-muted-foreground")}>{t.name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
