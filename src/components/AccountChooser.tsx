"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { errorMessage, setAccountSavings, type AccountBalance } from "../api";
import { accountRole, formatMoney, heldIn } from "../lib/currency";
import { Sheet } from "./Sheet";

/** One account with its switch. Also used while importing, before anything is saved. */
export function AccountSwitch({ account: a, spend, disabled, onChange }: { account: AccountBalance; spend: boolean; disabled?: boolean; onChange: (spend: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 py-2 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-sm font-medium truncate">{a.account}</span>
        <span className="block text-xs text-muted-foreground">
          <span className="amt">{formatMoney(heldIn(a), a.currency)}</span> · <span className="amt">{accountRole({ ...a, savings: !spend })}</span>
        </span>
      </span>
      <input type="checkbox" role="switch" aria-label={`Count ${a.account} as money to spend`} checked={spend} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-primary" />
    </label>
  );
}

/** A button that opens the choice of which accounts are money to spend. */
export function AccountChooser({ accounts, className }: { accounts: AccountBalance[]; className?: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const choose = async (account: string, spend: boolean) => {
    setBusy(true);
    setError("");
    try {
      await setAccountSavings(account, !spend);
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(errorMessage(e, "Could not save your choice."));
    } finally {
      setBusy(false);
    }
  };
  if (!accounts.length) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className ?? "min-h-11 text-sm font-medium text-primary hover:opacity-80 cursor-pointer"}>
        Choose accounts to spend from
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Money to spend" subtitle="Accounts that are off are savings.">
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Savings are left out of what you started with and what is left. Money you put in counts as saved. If you pay
            for something from savings, it still shows as spending.
          </p>
          <div className="divide-y divide-border">
            {accounts.map((a) => (
              <AccountSwitch key={a.account} account={a} spend={!a.savings} disabled={busy} onChange={(v) => void choose(a.account, v)} />
            ))}
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      </Sheet>
    </>
  );
}
