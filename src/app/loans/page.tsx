"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { createEntries, errorMessage, getBudgetWorkspace, getLoans, pickCurrentMonth, type Loan } from "../../api";
import { AppShell } from "../../components/AppShell";
import { Card } from "../../components/Card";
import { useRefreshMoney } from "../../components/EntrySheet";
import { Sheet } from "../../components/Sheet";
import { formatMoney } from "../../lib/currency";
import { formatNPR, formatShortDate, parseAmount, todayISO } from "../../lib/format";
import { openQuickAdd } from "../../lib/quickAddEvent";

const field = "w-full h-11 px-3 rounded-lg bg-background border border-input text-base lg:text-sm";

const PARTS = [
  { kind: "lent", title: "Owed to you", empty: "Nobody owes you anything.", action: "Got back", add: "Add money you lent" },
  { kind: "borrowed", title: "You owe", empty: "You owe nobody anything.", action: "Pay back", add: "Add money you borrowed" },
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
                              <span className="amt">{formatNPR(l.amount)}</span> · since {formatShortDate(l.since)}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setSettling(l)}
                            className="h-11 lg:h-9 shrink-0 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                          >
                            {p.action}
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
        {settling && <Settle key={settling.kind + settling.person} loan={settling} onDone={() => setSettling(null)} />}
      </Sheet>
    </AppShell>
  );
}

function Settle({ loan, onDone }: { loan: Loan; onDone: () => void }) {
  const refresh = useRefreshMoney();
  const { data } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false });
  const accounts = pickCurrentMonth(data?.months ?? [])?.accounts ?? [];
  const [amount, setAmount] = useState(String(loan.amount));
  const [account, setAccount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!(value > 0)) return setError("Enter an amount greater than 0.");
    setBusy(true);
    setError("");
    try {
      await createEntries([{ kind: loan.kind, category: "", name: loan.person, amount: -value, date, account, to_account: "", bucket: "", note: "" }]);
      await refresh();
      onDone();
    } catch (err) {
      setError(errorMessage(err, "Could not save."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">Amount (NPR)</span>
        <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} font-mono`} />
        <span className="block text-xs text-muted-foreground">For a part of it, enter just that part. The rest stays on the list.</span>
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">{loan.kind === "lent" ? "Paid into" : "Paid from"}</span>
        <select value={account} onChange={(e) => setAccount(e.target.value)} className={field}>
          <option value="">No account</option>
          {accounts.map((a) => (
            <option key={a.account} value={a.account}>
              {a.account} ({formatMoney(a.amount, a.currency)})
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">Date</span>
        <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={field} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full h-12 rounded-full bg-primary text-primary-foreground text-base font-bold hover:opacity-90 transition cursor-pointer disabled:opacity-50"
      >
        {busy ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
