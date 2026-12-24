"use client";

import { Card } from "../Card";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pagination } from "../Pagination";
import { useInfiniteList } from "../../lib/useInfiniteList";
import { Pencil, Save, Trash2 } from "lucide-react";
import { deleteDebt, errorMessage, getAllDebts, getDebts, saveDebt } from "../../api";
import { simulatePayoff, type PayoffPlan } from "../../lib/debt";
import { formatNPR, parseAmount } from "../../lib/format";
import { amountInputClass, iconButton, inputClass, primaryButton } from "./shared";

function monthsText(m: number | null): string {
  if (m === null) return "never";
  const y = Math.floor(m / 12);
  const r = m % 12;
  return [y ? `${y} yr` : "", r ? `${r} mo` : ""].filter(Boolean).join(" ") || "0 mo";
}

function PlanLine({ title, plan, note }: { title: string; plan: PayoffPlan; note: string }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{note}</p>
      {plan.months === null ? (
        <p className="text-sm text-destructive">These payments never clear the debt. Raise them.</p>
      ) : (
        <>
          <p className="text-sm text-foreground">
            Debt-free in <span className="font-mono tabular-nums font-bold">{monthsText(plan.months)}</span>, paying{" "}
            <span className="font-mono tabular-nums font-bold">{formatNPR(plan.totalInterest)}</span> interest.
          </p>
          <p className="text-xs text-muted-foreground">Cleared in order: {plan.order.join(" → ")}</p>
        </>
      )}
    </div>
  );
}

export function DebtsView() {
  const queryClient = useQueryClient();
  // One page at a time for the list; the payoff plan needs every debt, so it reads them all.
  const {
    items: pageDebts,
    total: debtTotal,
    isLoading,
    hasMore,
    isFetchingMore,
    fetchMore,
  } = useInfiniteList(["debts", "list"], getDebts);
  const { data: debts = [] } = useQuery({
    queryKey: ["debts", "all"],
    queryFn: getAllDebts,
    retry: false,
  });
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [apr, setApr] = useState("");
  const [minPay, setMinPay] = useState("");
  const [extra, setExtra] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const extraAmount = Math.max(0, parseAmount(extra) || 0);
  const plans = useMemo(() => {
    if (debts.length === 0) return null;
    return {
      snowball: simulatePayoff(debts, extraAmount, "snowball"),
      avalanche: simulatePayoff(debts, extraAmount, "avalanche"),
    };
  }, [debts, extraAmount]);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["debts"] }),
      queryClient.invalidateQueries({ queryKey: ["networth"] }),
    ]);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bal = parseAmount(balance);
    const rate = apr.trim() === "" ? 0 : parseAmount(apr);
    const min = minPay.trim() === "" ? 0 : parseAmount(minPay);
    if (!name.trim() || !(bal >= 0) || Number.isNaN(rate) || Number.isNaN(min)) {
      setError("Enter a name, the balance owed, and numbers for rate and payment.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await saveDebt({ name: name.trim(), balance: bal, apr: rate, min_payment: min });
      setName("");
      setBalance("");
      setApr("");
      setMinPay("");
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteDebt(id);
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const saves =
    plans && plans.snowball.months !== null && plans.avalanche.months !== null
      ? plans.snowball.totalInterest - plans.avalanche.totalInterest
      : 0;

  return (
    <div className="space-y-8">
      <Card className="space-y-3">
        <p className="text-sm text-muted-foreground max-w-2xl">
          List what you owe. Saving a debt with the same name updates it, and each update is
          remembered so your net worth chart shows the debt falling.
        </p>
        <form onSubmit={submit} className="flex flex-wrap gap-3 max-w-3xl">
          <input
            type="text"
            placeholder="Name, e.g. Bank loan"
            aria-label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${inputClass} flex-1 min-w-40`}
          />
          <input
            type="text"
            inputMode="decimal"
            placeholder="Owed (NPR)"
            aria-label="Balance owed"
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            className={`${amountInputClass} w-32`}
          />
          <input
            type="text"
            inputMode="decimal"
            placeholder="Interest % / yr"
            aria-label="Yearly interest percent"
            value={apr}
            onChange={(e) => setApr(e.target.value)}
            className={`${amountInputClass} w-32`}
          />
          <input
            type="text"
            inputMode="decimal"
            placeholder="Min / month"
            aria-label="Minimum monthly payment"
            value={minPay}
            onChange={(e) => setMinPay(e.target.value)}
            className={`${amountInputClass} w-32`}
          />
          <button type="submit" disabled={saving} className={primaryButton}>
            <Save className="size-4" />
            <span>Save</span>
          </button>
        </form>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </Card>

      {isLoading ? (
        <div className="h-24 rounded-md bg-muted animate-pulse" />
      ) : debtTotal === 0 ? (
        <p className="text-sm text-muted-foreground">No debts recorded. Nothing to plan.</p>
      ) : (
        <>
          <div className="divide-y divide-border">
            {pageDebts.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-3 min-h-14 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{d.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {d.apr}% a year · minimum <span className="amt">{formatNPR(d.min_payment)}</span> a month
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-sm font-mono tabular-nums font-medium mr-2">{formatNPR(d.balance)}</span>
                  <button
                    type="button"
                    aria-label={`Edit ${d.name}`}
                    onClick={() => {
                      setName(d.name);
                      setBalance(String(d.balance));
                      setApr(String(d.apr));
                      setMinPay(String(d.min_payment));
                    }}
                    className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" aria-label={`Remove ${d.name}`} onClick={() => remove(d.id)} className={iconButton}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            mode="infinite"
            hasMore={hasMore}
            isFetchingNextPage={isFetchingMore}
            onLoadMore={fetchMore}
            loadedCount={pageDebts.length}
            totalCount={debtTotal}
            itemLabel="debts"
          />

          <Card className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Extra you can pay each month on top of the minimums</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={extra}
                  onChange={(e) => setExtra(e.target.value)}
                  className={`${amountInputClass} w-40`}
                />
              </label>
            </div>
            {plans && (
              <div className="grid gap-6 lg:grid-cols-2">
                <PlanLine
                  title="Snowball"
                  plan={plans.snowball}
                  note="Smallest balance first. Quick wins keep you going."
                />
                <PlanLine
                  title="Avalanche"
                  plan={plans.avalanche}
                  note="Highest interest first. Costs the least overall."
                />
              </div>
            )}
            {saves > 0 && (
              <p className="text-sm text-foreground">
                Avalanche saves you about{" "}
                <span className="font-mono tabular-nums font-bold">{formatNPR(saves)}</span> in interest.
              </p>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
