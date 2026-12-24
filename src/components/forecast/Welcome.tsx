"use client";

import Link from "next/link";
import { ChevronRight, FileUp, PencilLine, Wallet } from "lucide-react";
import { Card } from "../Card";
import { openQuickAdd } from "../../lib/quickAddEvent";

/** First screen of an empty account: three ways to give the forecast something to work with. */
export function Welcome() {
  const row =
    "w-full flex items-center gap-4 min-h-16 py-3 text-left hover:bg-accent/50 active:bg-muted/50 transition-colors cursor-pointer";
  return (
    <Card className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight text-balance">
          Your forecast starts with what you already spent
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          One month is enough for a first guess. Six months or more makes it much better, so importing
          is the quickest way to a useful forecast.
        </p>
      </div>
      <div className="divide-y divide-border border-y border-border">
        <Link href="/import" className={row}>
          <FileUp className="size-5 text-primary shrink-0" />
          <span className="flex-1">
            <span className="block text-sm font-medium">Bring your data from Cashew or Excel</span>
            <span className="block text-xs text-muted-foreground">Fastest. Takes about a minute.</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
        <button type="button" onClick={() => openQuickAdd("income")} className={row}>
          <Wallet className="size-5 text-primary shrink-0" />
          <span className="flex-1">
            <span className="block text-sm font-medium">Add this month&apos;s income</span>
            <span className="block text-xs text-muted-foreground">Then you can see what is safe to spend.</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </button>
        <button type="button" onClick={() => openQuickAdd("expense")} className={row}>
          <PencilLine className="size-5 text-primary shrink-0" />
          <span className="flex-1">
            <span className="block text-sm font-medium">Write down something you spent</span>
            <span className="block text-xs text-muted-foreground">For example: lunch 250</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </button>
      </div>
    </Card>
  );
}
