"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppShell, MORE_GROUPS } from "../../components/AppShell";
import { Card } from "../../components/Card";

/** Phones: everything that is not in the bar. On a wide screen the sidebar has these. */
export default function MorePage() {
  return (
    <AppShell title="More">
      <nav aria-label="More pages" className="max-w-xl space-y-4">
        {MORE_GROUPS.map((g) => (
          <Card key={g.label} className="space-y-2">
            <h2 className="text-base font-bold">{g.label}</h2>
            <ul className="-mx-2 space-y-1">
              {g.items.map(({ href, label, hint, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} className="flex items-center gap-4 min-h-17 px-2 py-2 rounded-xl hover:bg-accent/60 active:bg-muted transition-colors">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                      <Icon className="size-5.5" />
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block text-sm font-bold">{label}</span>
                      <span className="block text-xs text-muted-foreground">{hint}</span>
                    </span>
                    <ChevronRight className="size-4.5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </nav>
    </AppShell>
  );
}
