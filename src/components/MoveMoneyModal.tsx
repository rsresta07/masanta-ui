"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight } from "lucide-react";
import { clsx } from "clsx";
import {
  errorMessage,
  getBudgetWorkspace,
  moveGoalMoney,
  pickCurrentMonth,
  type SavingsPlanItem,
} from "../api";
import { formatMoney } from "../lib/currency";
import { formatNPR } from "../lib/format";
import { goalMoneyFrom } from "../lib/whatif";
import { Sheet } from "./Sheet";

const inputClass =
  "w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm";

type Direction = "to_goal" | "to_account";

/**
 * Moves money between an account and a savings goal. The account, the goal and this month's
 * sheet change together, so the same money is never held in two places.
 */
export function MoveMoneyModal({
  goal,
  onClose,
}: {
  goal: SavingsPlanItem | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={!!goal}
      onClose={onClose}
      title={goal ? `Move money: ${goal.name}` : ""}
      subtitle={goal && `Holds ${formatNPR(goal.collected_total)}${goal.target_amount > 0 ? ` of ${formatNPR(goal.target_amount)}` : ""}`}
    >
      {/* Keyed by goal so every opening starts with a fresh form. */}
      {goal && <MoveForm key={goal.name} goal={goal} onClose={onClose} />}
    </Sheet>
  );
}

function MoveForm({ goal, onClose }: { goal: SavingsPlanItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });
  const accounts = useMemo(
    () => pickCurrentMonth(data?.months ?? [])?.accounts ?? [],
    [data],
  );

  const [direction, setDirection] = useState<Direction>("to_goal");
  const [accountPick, setAccountPick] = useState("");
  const [keepPick, setKeepPick] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const account = accountPick || accounts[0]?.account || "";
  const keep = keepPick || (direction === "to_goal" ? account : goalMoneyFrom(goal, account, accounts));
  const heldIn = (a: string) => goal.places?.find((p) => p.account.toLowerCase() === a.toLowerCase())?.amount;
  const selected = accounts.find((a) => a.account === account);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal) return;
    const value = parseFloat(amount);
    if (!account) return setError("Add an account first (Settings → Accounts).");
    if (Number.isNaN(value) || value <= 0) return setError("Enter an amount greater than 0.");
    if (direction === "to_account" && value > goal.collected_total + 0.004) {
      return setError(`${goal.name} holds only ${formatNPR(goal.collected_total)}.`);
    }
    setSaving(true);
    setError("");
    try {
      await moveGoalMoney({ goal: goal.name, account, amount: value, direction, keep_in: keep });
      await Promise.all(
        ["savings", "budget-workspace", "transactions", "networth", "insights"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Could not move the money."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div role="tablist" className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-md bg-muted">
        {(
          [
            ["to_goal", "Account → goal"],
            ["to_account", "Goal → account"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={direction === value}
            onClick={() => {
              setDirection(value);
              setKeepPick("");
            }}
            className={clsx(
              "h-9 rounded-sm text-sm font-medium transition-colors cursor-pointer",
              direction === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="mv-account" className="block text-xs text-muted-foreground mb-1">
            {direction === "to_goal" ? "Take from" : "Put into"}
          </label>
          <select
            id="mv-account"
            value={account}
            onChange={(e) => setAccountPick(e.target.value)}
            className={inputClass}
          >
            {accounts.map((a) => (
              <option key={a.account} value={a.account}>
                {a.account} ({formatMoney(a.amount, a.currency)})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="mv-keep" className="block text-xs text-muted-foreground mb-1">
            {direction === "to_goal" ? "Keep it in" : "Take it out of"}
          </label>
          <select id="mv-keep" value={keep} onChange={(e) => setKeepPick(e.target.value)} className={inputClass}>
            {accounts.map((a) => (
              <option key={a.account} value={a.account}>
                {a.account === account ? `Same account (${account})` : a.account}
                {a.account !== account && heldIn(a.account) ? ` (holds ${formatNPR(heldIn(a.account) ?? 0)})` : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="mv-amount" className="block text-xs text-muted-foreground mb-1">
            Amount (NPR)
          </label>
          <input
            id="mv-amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            autoFocus
            placeholder="1000.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={clsx(inputClass, "font-mono tabular-nums")}
          />
          {selected && selected.currency && selected.currency !== "NPR" && (
            <p className="text-[11px] text-muted-foreground mt-1">
              {selected.account} is in {selected.currency}; the amount is converted at today&apos;s rate.
            </p>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground">
          {direction === "to_goal"
            ? "The account goes down, the goal goes up, and it shows as savings this month. Net worth does not change."
            : "The goal goes down and the account goes up. It shows as taken from savings, not as income. Net worth does not change."}
        </p>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-11 lg:h-10 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || accounts.length === 0}
            className="flex-1 h-11 lg:h-10 flex items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
          >
            <ArrowLeftRight className="size-4" />
            <span>{saving ? "Moving..." : "Move money"}</span>
          </button>
        </div>
      </form>
    </>
  );
}
