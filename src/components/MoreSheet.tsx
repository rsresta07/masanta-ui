"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { dropLayer } from "../lib/backStack";
import type { NavItem } from "./AppShell";
import { Sheet } from "./Sheet";

/** Phones: the rest of the app, sliding up from the More button. */
export function MoreSheet({ open, onClose, items, pathname }: { open: boolean; onClose: () => void; items: NavItem[]; pathname: string }) {
  return (
    <Sheet open={open} onClose={onClose} title="More">
      <nav aria-label="More pages" className="-mx-2">
        {items.map(({ href, label, hint, icon: Icon }) => {
          const active = pathname === href;
          return (
            // replace: the sheet's own history step becomes the new page, so Back returns to where you were.
            <Link
              key={href}
              href={href}
              replace
              onClick={() => {
                if (!active) dropLayer();
                onClose();
              }}
              aria-current={active ? "page" : undefined}
              className={clsx("flex items-center gap-4 min-h-14 px-2 py-1.5 rounded-xl active:bg-muted transition-colors", active && "bg-primary/10")}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground truncate">{hint}</span>
              </span>
            </Link>
          );
        })}
      </nav>
    </Sheet>
  );
}
