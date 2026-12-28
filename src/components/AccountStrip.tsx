"use client";

import Link from "next/link";
import type { AccountBalance } from "../api";
import { formatMoney, heldIn, totalInNPR } from "../lib/currency";
import { formatNPR } from "../lib/format";
import { AccountChooser } from "./AccountChooser";
import { Card } from "./Card";

/** The money to spend and every account, savings last. On phones the accounts are a row to swipe; wider screens wrap. */
export function AccountStrip({ accounts, rates }: { accounts: AccountBalance[]; rates: Record<string, number> }) {
  if (accounts.length === 0) {
    return (
      <Card className="space-y-1">
        <h2 className="text-base font-bold">Accounts</h2>
        <p className="text-sm text-muted-foreground">No accounts yet. Add your bank, your wallet or your cash.</p>
        <Link href="/settings?tab=accounts" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:opacity-80">
          Add an account
        </Link>
      </Card>
    );
  }
  const spend = accounts.filter((a) => !a.savings);
  const sorted = [...accounts].sort((a, b) => Number(!!a.savings) - Number(!!b.savings) || Number(heldIn(b) !== 0) - Number(heldIn(a) !== 0));
  const card = "shrink-0 min-w-32 rounded-2xl px-4 py-3";
  return (
    <section aria-label="Accounts" className="space-y-1">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap">
      <Link href="/settings" className={`${card} bg-primary text-primary-foreground hover:opacity-90 transition`}>
        <span className="block text-xs opacity-85">{spend.length < accounts.length ? "Money to spend" : "All accounts"}</span>
        <span className="block font-mono text-base font-bold mt-0.5">{formatNPR(totalInNPR(spend, rates).total)}</span>
      </Link>
      <div className="flex gap-3 max-md:-mx-4 max-md:px-4 max-md:overflow-x-auto md:contents">
      {sorted.map((a) => (
        <div key={a.account} className={`${card} bg-card`}>
          <span className="block text-xs text-muted-foreground truncate">{a.account}{a.savings && " · savings"}</span>
          <span className="block font-mono text-base font-bold mt-0.5 whitespace-nowrap">{formatMoney(heldIn(a), a.currency)}</span>
          {!!a.in_goals && <span className="block text-xs text-muted-foreground whitespace-nowrap">{a.amount > 0 ? <span className="amt">{formatMoney(a.in_goals, a.currency)}</span> : "all"} for goals</span>}
        </div>
      ))}
      </div>
      </div>
      <AccountChooser accounts={accounts} />
    </section>
  );
}
