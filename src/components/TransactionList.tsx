"use client";

import { useMemo } from "react";
import { clsx } from "clsx";
import type { Transaction } from "../api";
import { formatMoney } from "../lib/currency";
import { formatDay, formatNPR, formatTime } from "../lib/format";
import { loanIsOpen, loanState } from "../lib/loans";
import { SAVINGS_BUCKET } from "../lib/money";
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

function Row({ t, currency, goalView, onOpen }: { t: Transaction; currency?: string; goalView?: boolean; onOpen: (t: Transaction) => void }) {
  const isTransfer = t.kind === "transfer";
  const isSaving = t.kind === "expense" && t.bucket === SAVINGS_BUCKET;
  const back = t.amount < 0;
  const loan = t.kind === "lent" ? (back ? "gave it back" : "lent") : t.kind === "borrowed" ? (back ? "paid back" : "borrowed") : "";
  // Seen from its goal, + is money that went in; elsewhere + is money that came to you.
  const cameIn = t.kind === "income" || t.kind === "borrowed" || (isSaving && goalView);
  const value = cameIn ? t.amount : -t.amount;
  const where = isTransfer
    ? t.account && t.to_account ? `${t.account} to ${t.to_account}` : t.account || t.to_account
    : t.account && isSaving ? `${back ? "to" : "from"} ${t.account}` : t.account;
  // A loan is blue while it is open and grey once settled.
  const loanColor = loanIsOpen(t) ? "text-loan" : "text-muted-foreground";
  const details = [
    [loan, loanState(t, formatNPR)].filter(Boolean).join(", ") || (t.description !== t.category_name && !(goalView && isSaving) && t.category_name),
    where,
    isSaving && t.to_account && `${back ? "out of" : "kept in"} ${t.to_account}`,
    isSaving && !goalView && (back ? "taken from savings" : "moved to savings"),
    !goalView && t.goal && `${cameIn ? "to" : "from"} ${t.goal}`,
    !t.linked && !loan && "not counted",
    formatTime(t.time),
    t.note,
  ].filter(Boolean).join(" · ");
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(t)}
        className="w-full flex items-center gap-3 min-h-14 px-3 py-2 rounded-xl text-left hover:bg-accent/60 active:bg-muted transition-colors cursor-pointer"
      >
        <CategoryIcon name={loan ? "Loan" : t.category_name} transfer={isTransfer} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium truncate">{t.description}</span>
          {details && <span className="block text-xs text-muted-foreground truncate">{details}</span>}
        </span>
        {isTransfer ? (
          <span className="font-mono text-sm font-medium text-muted-foreground">{formatMoney(t.amount, currency)}</span>
        ) : (isSaving || loan) && !goalView ? (
          <span className={clsx("font-mono text-sm font-medium whitespace-nowrap", loan ? loanColor : "text-muted-foreground")}>
            {value > 0 && "+"}
            {formatNPR(Math.abs(t.amount))}
          </span>
        ) : (
          <Signed value={value} className={clsx("text-sm font-bold", loan ? loanColor : value > 0 ? "text-primary" : "text-foreground")} />
        )}
      </button>
    </li>
  );
}

/** Entries grouped by day, newest first; tapping one opens it for editing. */
export function TransactionList({
  items,
  currencies,
  goalView,
  onOpen = openEntry,
}: {
  items: Transaction[];
  /** Shown for one goal: signs follow the goal, and day totals are left out. */
  goalView?: boolean;
  onOpen?: (t: Transaction) => void;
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
          <h3 className={clsx("flex items-baseline justify-between px-3 text-xs font-medium text-muted-foreground", goalView ? "pb-1" : "sticky top-[calc(3.5rem+env(safe-area-inset-top))] lg:top-14 z-10 bg-card py-2")}>
            <span>{formatDay(d.date)}</span>
            {!goalView && <Signed value={d.total} />}
          </h3>
          <ul>
            {d.items.map((t) => (
              <Row key={t.id} t={t} currency={currencies?.[t.account]} goalView={goalView} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
