"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CloudOff, X } from "lucide-react";
import { errorMessage, getBudgetWorkspace } from "../api";
import {
  QUEUE_EVENT,
  addDropped,
  clearDropped,
  droppedLines,
  queuedLines,
  removeQueued,
} from "../lib/offlineQueue";
import { todayISO } from "../lib/format";
import { isNetworkError, planQuickLine, savePlan } from "../lib/quickEntry";

const FLUSH_INTERVAL_MS = 30_000;

/** Sends entries typed while offline once the connection is back, and shows what is waiting. */
export function OfflineSync() {
  const queryClient = useQueryClient();
  const [waiting, setWaiting] = useState(0);
  const [dropped, setDropped] = useState<{ line: string; reason: string }[]>([]);
  const flushing = useRef(false);

  const refresh = useCallback(() => {
    setWaiting(queuedLines().length);
    setDropped(droppedLines());
  }, []);

  const flush = useCallback(async () => {
    if (flushing.current || queuedLines().length === 0) return;
    flushing.current = true;
    try {
      for (const item of queuedLines()) {
        try {
          if (item.entries?.length) {
            await savePlan({ entries: item.entries, tag: item.tag, unsure: false, accountGuessed: false });
            removeQueued(item.id);
            continue;
          }
          // Fresh months each time: the previous entry changed them.
          const ws = await getBudgetWorkspace();
          const result = planQuickLine({
            line: item.line,
            date: item.date,
            today: todayISO(),
            months: ws.months,
            looks: ws.looks,
          });
          if (!result.ok) {
            addDropped(item.line, result.message);
            removeQueued(item.id);
            continue;
          }
          await savePlan(result.plan);
          removeQueued(item.id);
        } catch (err) {
          if (isNetworkError(err)) break; // still offline; try again later
          const status = (err as { response?: { status?: number } })?.response?.status ?? 0;
          if (status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429) {
            addDropped(item.line, errorMessage(err, "The server refused this entry."));
            removeQueued(item.id);
            continue;
          }
          break; // signed out or server trouble: keep the rest
        }
      }
      await queryClient.invalidateQueries();
    } finally {
      flushing.current = false;
      refresh();
    }
  }, [queryClient, refresh]);

  useEffect(() => {
    const onChange = () => refresh();
    const onOnline = () => void flush();
    const first = window.setTimeout(() => {
      refresh();
      void flush();
    }, 0);
    window.addEventListener(QUEUE_EVENT, onChange);
    window.addEventListener("online", onOnline);
    const timer = window.setInterval(() => void flush(), FLUSH_INTERVAL_MS);
    return () => {
      window.removeEventListener(QUEUE_EVENT, onChange);
      window.removeEventListener("online", onOnline);
      window.clearInterval(timer);
      window.clearTimeout(first);
    };
  }, [flush, refresh]);

  if (waiting === 0 && dropped.length === 0) return null;

  return (
    <div className="fixed bottom-24 left-1/2 z-40 w-[min(92vw,26rem)] -translate-x-1/2 space-y-2">
      {waiting > 0 && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground shadow-lg"
        >
          <CloudOff className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="flex-1">
            {waiting} {waiting === 1 ? "entry" : "entries"} waiting to sync
          </span>
          <button
            type="button"
            onClick={() => void flush()}
            className="text-xs font-medium text-primary hover:underline"
          >
            Retry
          </button>
        </div>
      )}
      {dropped.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground shadow-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">
              {dropped.length} offline {dropped.length === 1 ? "entry" : "entries"} could not be saved
            </span>
            <button type="button" aria-label="Dismiss" onClick={clearDropped}>
              <X className="size-4" />
            </button>
          </div>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {dropped.map((d, i) => (
              <li key={i}>
                “{d.line}”: {d.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
