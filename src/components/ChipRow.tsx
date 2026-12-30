"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { clsx } from "clsx";

export interface Choice<K extends string> {
  key: K;
  label: string;
  /** A second, quieter line, such as what an account holds. */
  detail?: string;
  icon?: ReactNode;
}

/** A named row of choices to scroll sideways; one is on, and it stays in sight. Takes the place of a dropdown in a form. */
export function ChipRow<K extends string>({ label, hideLabel, options, value, onChange }: { label: string; /** The label is already on screen; keep it for screen readers. */ hideLabel?: boolean; options: readonly Choice<K>[]; value: K | null; onChange: (key: K) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const chosen = useRef<HTMLButtonElement>(null);
  const count = options.length;
  useEffect(() => {
    const [r, b] = [row.current, chosen.current];
    if (r && b) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2 });
  }, [value, count]);
  return (
    <div className="min-w-0 space-y-1">
      {!hideLabel && <p className="text-xs text-muted-foreground">{label}</p>}
      <div ref={row} role="group" aria-label={label} className="relative flex gap-1.5 overflow-x-auto overscroll-x-contain py-0.5">
        {options.map((o) => {
          const on = o.key === value;
          return (
            <button
              key={o.key}
              ref={on ? chosen : undefined}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.key)}
              className={clsx(
                "flex shrink-0 items-center gap-1.5 min-h-11 lg:min-h-9 rounded-full px-3.5 py-1 text-left text-sm font-medium whitespace-nowrap transition cursor-pointer",
                on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:opacity-80",
              )}
            >
              {o.icon}
              <span>
                <span className="block leading-tight">{o.label}</span>
                {o.detail && <span className="block font-mono text-xs font-normal leading-tight">{o.detail}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
