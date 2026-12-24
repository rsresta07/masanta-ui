"use client";

import { Eye, EyeOff } from "lucide-react";
import { clsx } from "clsx";
import { useHiddenAmounts } from "../lib/prefs";

/** Shows or hides every amount in the app; sits next to the big figure. */
export function EyeButton({ className }: { className?: string }) {
  const { hidden, toggle } = useHiddenAmounts();
  const Icon = hidden ? EyeOff : Eye;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={hidden ? "Show amounts" : "Hide amounts"}
      aria-pressed={hidden}
      className={clsx(
        "shrink-0 flex items-center justify-center size-11 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95 transition cursor-pointer",
        className,
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}
