"use client";

import { useMemo } from "react";
import { clsx } from "clsx";
import type { Transaction } from "../api";
import { formatMoney } from "../lib/currency";
import { formatDay, formatNPR } from "../lib/format";
import { openEntry } from "../lib/quickAddEvent";
import { CategoryIcon } from "./CategoryIcon";

/** A signed amount as people read it: + in, − out. */
function Signed({ value, className }: { value: number; className?: string }) {
  return (
    <span className={clsx("font-mono whitespace-nowrap", className)}>
      {value > 0 ? "+" : value < 0 ? "−" : ""}
      {formatNPR(Math.abs(value))}
    </span>
  );
}

function Row({ t, currency }: { t: Transaction; currency?: string }) {
  const isTransfer = t.kind === "transfer";
  const value = t.kind === "income" ? t.amount : -t.amount;
  const where = isTransfer ? `${t.account} to ${t.to_account}` : t.account;
  const details = [t.description !== t.category_name && t.category_name, where, t.note].filter(Boolean).join(" · ");
  return (
    <li>
      <button
        type="button"
        onClick={() => openEntry(t)}
        className="w-full flex items-center gap-3 min-h-14 px-3 py-2 rounded-xl text-left hover:bg-accent/60 active:bg-muted transition-colors cursor-pointer"
      >
        <CategoryIcon name={t.category_name} transfer={isTransfer} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium truncate">{t.description}</span>
          {details && <span className="block text-xs text-muted-foreground truncate">{details}</span>}
        </span>
        {isTransfer ? (
          <span className="font-mono text-sm font-medium text-muted-foreground">{formatMoney(t.amount, currency)}</span>
        ) : (
          <Signed value={value} className={clsx("text-sm font-bold", value > 0 ? "text-primary" : "text-foreground")} />
        )}
      </button>
    </li>
  );
}

/** Entries grouped by day, newest first; tapping one opens it for editing. */
export function TransactionList({
  items,
  currencies,
}: {
  items: Transaction[];
  /** Account name to currency, for transfers between foreign accounts. */
  currencies?: Record<string, string>;
}) {
  const days = useMemo(() => {
    const out: { date: string; total: number; items: Transaction[] }[] = [];
    for (const t of items) {
      let day = out[out.length - 1];
      if (day?.date !== t.date) {
        day = { date: t.date, total: t.day_total ?? 0, items: [] };
        out.push(day);
      }
      day.items.push(t);
    }
    return out;
  }, [items]);

  return (
    <div className="space-y-5">
      {days.map((d) => (
        <section key={d.date} aria-label={formatDay(d.date)}>
          <h3 className="flex items-baseline justify-between px-3 pb-1 text-xs font-medium text-muted-foreground">
            <span>{formatDay(d.date)}</span>
            <Signed value={d.total} />
          </h3>
          <ul>
            {d.items.map((t) => (
              <Row key={t.id} t={t} currency={currencies?.[t.account]} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
