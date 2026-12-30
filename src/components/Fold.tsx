"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { clsx } from "clsx";

const FOLD_SECONDS = 0.2;

/**
 * One section of a card that folds. Closed, it still answers its question: the figure stands on the right.
 * Each folds by itself, so nothing moves away under the finger. Put several in a `Folds`.
 */
export function Fold({ icon: Icon, label, hint, value, startOpen = false, children }: { icon: LucideIcon; label: string; hint?: string; value?: ReactNode; startOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  const still = useReducedMotion();
  const id = useId();
  return (
    <section>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="w-full flex items-center gap-3 min-h-16 px-2 py-2 rounded-xl text-left hover:bg-accent/60 active:bg-muted transition-colors cursor-pointer"
        >
          <span className={clsx("flex size-10 shrink-0 items-center justify-center rounded-full transition-colors", open ? "bg-primary text-primary-foreground" : "bg-primary/15 text-primary")}>
            <Icon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{label}</span>
            {hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}
          </span>
          {value !== undefined && <span className="shrink-0 text-sm font-mono tabular-nums font-bold">{value}</span>}
          <ChevronDown className={clsx("size-4.5 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
        </button>
      </h2>
      <div id={id}>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: still ? 0 : FOLD_SECONDS, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="space-y-4 px-2 pt-2 pb-5">{children}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

/** Folding sections under each other, with a hairline between them. */
export function Folds({ children }: { children: ReactNode }) {
  return <div className="-mx-2 divide-y divide-border *:py-1">{children}</div>;
}
