"use client";

import { useEffect, useState } from "react";
import { CONFIRM_EVENT, type ConfirmRequest } from "../lib/confirm";
import { Sheet } from "./Sheet";

/** Answers askConfirm(); mounted once in AppShell. */
export function ConfirmSheet() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const ask = (e: Event) => {
      setRequest((e as CustomEvent<ConfirmRequest>).detail);
      setOpen(true);
    };
    window.addEventListener(CONFIRM_EVENT, ask);
    return () => window.removeEventListener(CONFIRM_EVENT, ask);
  }, []);

  const answer = (yes: boolean) => {
    setOpen(false);
    request?.resolve(yes);
  };

  return (
    <Sheet open={open} onClose={() => answer(false)} title={request?.title ?? ""} subtitle={request?.detail}>
      <div className="grid grid-cols-2 gap-3 pt-3">
        <button type="button" onClick={() => answer(false)} className="h-12 lg:h-11 rounded-full bg-secondary text-secondary-foreground text-sm font-medium cursor-pointer hover:opacity-90 transition">
          Cancel
        </button>
        <button type="button" onClick={() => answer(true)} className="h-12 lg:h-11 rounded-full bg-destructive text-destructive-foreground text-sm font-bold cursor-pointer hover:opacity-90 transition">
          {request?.action ?? "Delete"}
        </button>
      </div>
    </Sheet>
  );
}
