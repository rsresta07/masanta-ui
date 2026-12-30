"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { createEntries, errorMessage, getBudgetWorkspace, pickCurrentMonth, type Loan } from "../api";
import { accountDetail } from "../lib/currency";
import { clockOf, formatNPR, parseAmount, todayISO } from "../lib/format";
import { useRefreshMoney } from "../lib/useRefreshMoney";
import { ChipRow } from "./ChipRow";
import { DateField } from "./DateField";

const field = "w-full h-11 px-3 rounded-lg bg-background border border-input text-base lg:text-sm";

/** What the person says when it is done, on every button that settles a loan. */
export const SETTLE = { lent: "Got it back", borrowed: "I paid it back" } as const;

/** Money that came back: saved as an entry of its own, so nothing has to be deleted. `loan` is all that is open with one person. */
export function SettleLoan({ loan, account: first = "", onDone }: { loan: Loan; account?: string; onDone: () => void }) {
  const refresh = useRefreshMoney();
  const { data } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false });
  const accounts = pickCurrentMonth(data?.months ?? [])?.accounts ?? [];
  const [amount, setAmount] = useState(String(loan.amount));
  const [accountPick, setAccount] = useState<string | null>(null);
  const account = accountPick ?? (accounts.some((a) => a.account === first) ? first : "");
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
      await createEntries([{ kind: loan.kind, category: "", name: loan.person, amount: -value, date, time: clockOf(new Date()), account, to_account: "", bucket: "", note: "" }]);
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
        <span className="block text-xs text-muted-foreground">
          <span className="amt">{formatNPR(loan.amount)}</span> is open with {loan.person} in all. For a part of it, enter just that part. The rest stays open.
        </span>
      </label>
      <ChipRow
        label={loan.kind === "lent" ? "Paid into" : "Paid from"}
        value={account}
        onChange={setAccount}
        options={[{ key: "", label: "No account" }, ...accounts.map((a) => ({ key: a.account, label: a.account, detail: accountDetail(a) }))]}
      />
      <DateField label="Date" value={date} onChange={setDate} />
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
        {busy ? "Saving..." : SETTLE[loan.kind]}
      </button>
    </form>
  );
}
