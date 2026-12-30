"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { errorMessage, getLoans, type Loan } from "../../api";
import { AppShell } from "../../components/AppShell";
import { Card } from "../../components/Card";
import { SETTLE, SettleLoan } from "../../components/SettleLoan";
import { Sheet } from "../../components/Sheet";
import { formatNPR, formatShortDate } from "../../lib/format";
import { openQuickAdd } from "../../lib/quickAddEvent";

const PARTS = [
  { kind: "lent", title: "Owed to you", empty: "Nobody owes you anything.", add: "Add money you lent" },
  { kind: "borrowed", title: "You owe", empty: "You owe nobody anything.", add: "Add money you borrowed" },
] as const;

/** Who owes you and whom you owe. Everything here comes from lent and borrowed entries. */
export default function LoansPage() {
  const { data: loans = [], isLoading, error } = useQuery({ queryKey: ["loans"], queryFn: getLoans, retry: false });
  const [settling, setSettling] = useState<Loan | null>(null);

  return (
    <AppShell title="Lent and borrowed" subtitle="Who owes you, and whom you owe">
      {isLoading ? (
        <div className="h-64 rounded-2xl bg-muted animate-pulse" aria-label="Loading loans" />
      ) : error ? (
        <p role="alert" className="py-8 text-sm text-destructive">
          {errorMessage(error, "Could not load your loans.")}
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 md:items-start">
            {PARTS.map((p) => {
              const list = loans.filter((l) => l.kind === p.kind);
              return (
                <Card key={p.kind} className="space-y-3">
                  <div>
                    <h2 className="text-base font-bold">{p.title}</h2>
                    <p className="text-sm text-muted-foreground">
                      {list.length ? <span className="amt">{formatNPR(list.reduce((s, l) => s + l.amount, 0))} in all</span> : p.empty}
                    </p>
                  </div>
                  {list.length > 0 && (
                    <ul className="divide-y divide-border">
                      {list.map((l) => (
                        <li key={l.person} className="flex items-center justify-between gap-3 py-2.5">
                          <span className="min-w-0">
                            <span className="block text-sm font-medium truncate">{l.person}</span>
                            <span className="block text-xs text-muted-foreground">
                              <span className="amt font-medium text-loan">{formatNPR(l.amount)}</span> · since {formatShortDate(l.since)}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setSettling(l)}
                            className="h-11 lg:h-9 shrink-0 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                          >
                            {SETTLE[p.kind]}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    onClick={() => openQuickAdd(p.kind)}
                    className="flex items-center gap-1.5 min-h-11 text-sm font-medium text-primary hover:opacity-80 cursor-pointer"
                  >
                    <Plus className="size-4" />
                    {p.add}
                  </button>
                </Card>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            Lending is not spending and borrowing is not income. Loans with interest, such as from a bank, belong under
            Planner, Debts.
          </p>
        </div>
      )}
      <Sheet
        open={settling !== null}
        onClose={() => setSettling(null)}
        title={settling?.kind === "lent" ? `Back from ${settling.person}` : `Pay back ${settling?.person ?? ""}`}
      >
        {settling && <SettleLoan key={settling.kind + settling.person} loan={settling} onDone={() => setSettling(null)} />}
      </Sheet>
    </AppShell>
  );
}
