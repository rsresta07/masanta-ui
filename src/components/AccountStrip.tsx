"use client";

import Link from "next/link";
import type { AccountBalance } from "../api";
import { formatMoney, totalInNPR } from "../lib/currency";
import { formatNPR } from "../lib/format";

/** The total and every account. Phones get a grid without the empty ones; wider screens a row of all. */
export function AccountStrip({ accounts, rates }: { accounts: AccountBalance[]; rates: Record<string, number> }) {
  if (accounts.length === 0) return null;
  const sorted = [...accounts].sort((a, b) => Number(b.amount !== 0) - Number(a.amount !== 0));
  const card = "min-w-0 md:shrink-0 md:min-w-32 rounded-2xl px-4 py-3";
  return (
    <section aria-label="Accounts" className="grid grid-cols-2 gap-3 md:flex md:overflow-x-auto md:pb-1">
      <Link href="/settings" className={`${card} max-md:col-span-2 bg-primary text-primary-foreground hover:opacity-90 transition`}>
        <span className="block text-xs opacity-85">All accounts</span>
        <span className="block font-mono text-base font-bold mt-0.5">{formatNPR(totalInNPR(accounts, rates).total)}</span>
      </Link>
      {sorted.map((a) => (
        <div key={a.account} className={`${card} bg-card ${a.amount === 0 ? "max-md:hidden" : ""}`}>
          <span className="block text-xs text-muted-foreground truncate">{a.account}</span>
          <span className="block font-mono text-base font-bold mt-0.5 whitespace-nowrap">{formatMoney(a.amount, a.currency)}</span>
        </div>
      ))}
    </section>
  );
}
