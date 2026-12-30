"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import type { AccountBalance } from "../api";
import { formatMoney, heldIn } from "../lib/currency";
import { Card } from "./Card";

/** Every account with what it holds, savings last, then the way to edit them. On phones a row to swipe; wider screens wrap. */
export function AccountStrip({ accounts }: { accounts: AccountBalance[] }) {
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
  const sorted = [...accounts].sort((a, b) => Number(!!a.savings) - Number(!!b.savings) || Number(heldIn(b) !== 0) - Number(heldIn(a) !== 0));
  const card = "shrink-0 rounded-2xl px-4 py-3";
  return (
    <section aria-label="Accounts" className="space-y-2">
      <h2 className="text-sm text-muted-foreground">Accounts</h2>
      <div className="flex gap-3 max-md:-mx-4 max-md:px-4 max-md:overflow-x-auto md:flex-wrap">
        {sorted.map((a) => (
          <div key={a.account} className={`${card} min-w-32 bg-card`}>
            <span className="block text-xs text-muted-foreground truncate">{a.account}</span>
            <span className="block font-mono text-base font-bold mt-0.5 whitespace-nowrap">{formatMoney(heldIn(a), a.currency)}</span>
          </div>
        ))}
        <Link href="/settings?tab=accounts" className={`${card} flex items-center gap-2 bg-secondary text-primary text-sm font-bold whitespace-nowrap hover:opacity-80 transition`}>
          <Pencil className="size-4" />
          Edit accounts
        </Link>
      </div>
    </section>
  );
}
