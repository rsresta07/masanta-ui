"use client";

import type { InstallGuide } from "../../lib/install";
import { Sheet } from "../Sheet";

/** The steps for browsers that have no install button of their own, such as Safari. */
export function InstallGuideSheet({ guide, onClose }: { guide: InstallGuide | null; onClose: () => void }) {
  return (
    <Sheet open={!!guide} onClose={onClose} title={guide?.title ?? "Install"} subtitle={guide?.intro}>
      <ol className="space-y-4 pt-2">
        {guide?.steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary text-sm font-bold tabular-nums">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{s.title}</p>
              <p className="text-sm text-muted-foreground">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={onClose}
        className="mt-6 w-full h-11 rounded-full bg-primary text-primary-foreground text-sm font-medium active:scale-95 transition cursor-pointer"
      >
        Got it
      </button>
    </Sheet>
  );
}
