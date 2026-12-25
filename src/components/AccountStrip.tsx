"use client";

import Link from "next/link";
import type { AccountBalance } from "../api";
import { formatMoney, heldIn, totalInNPR } from "../lib/currency";
import { formatNPR } from "../lib/format";
import { AccountChooser } from "./AccountChooser";

/** The money to spend and every account, savings last. Phones get a grid without the empty ones; wider screens a row of all. */
export function AccountStrip({ accounts, rates }: { accounts: AccountBalance[]; rates: Record<string, number> }) {
  if (accounts.length === 0) return null;
  const spend = accounts.filter((a) => !a.savings);
  const sorted = [...accounts].sort((a, b) => Number(!!a.savings) - Number(!!b.savings) || Number(heldIn(b) !== 0) - Number(heldIn(a) !== 0));
  const card = "min-w-0 md:shrink-0 md:min-w-32 rounded-2xl px-4 py-3";
  return (
    <section aria-label="Accounts" className="space-y-1">
      <div className="grid grid-cols-2 gap-3 md:flex md:overflow-x-auto md:pb-1">
      <Link href="/settings" className={`${card} max-md:col-span-2 bg-primary text-primary-foreground hover:opacity-90 transition`}>
        <span className="block text-xs opacity-85">{spend.length < accounts.length ? "Money to spend" : "All accounts"}</span>
        <span className="block font-mono text-base font-bold mt-0.5">{formatNPR(totalInNPR(spend, rates).total)}</span>
      </Link>
      {sorted.map((a) => (
        <div key={a.account} className={`${card} bg-card ${heldIn(a) === 0 ? "max-md:hidden" : ""}`}>
          <span className="block text-xs text-muted-foreground truncate">{a.account}{a.savings && " · savings"}</span>
          <span className="block font-mono text-base font-bold mt-0.5 whitespace-nowrap">{formatMoney(heldIn(a), a.currency)}</span>
          {!!a.in_goals && <span className="block text-xs text-muted-foreground whitespace-nowrap">{a.amount > 0 ? <span className="amt">{formatMoney(a.in_goals, a.currency)}</span> : "all"} for goals</span>}
        </div>
      ))}
      </div>
      <AccountChooser accounts={accounts} />
    </section>
  );
}
