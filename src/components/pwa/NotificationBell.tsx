"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, CalendarClock, Gauge, PencilLine, PieChart, type LucideIcon } from "lucide-react";
import { clsx } from "clsx";
import { getNotifications, markNotificationsRead, type AppNotification, type NotificationKind } from "../../api";
import { dropLayer } from "../../lib/backStack";
import { openQuickAdd } from "../../lib/quickAddEvent";
import { useInfiniteList } from "../../lib/useInfiniteList";
import { UNREAD_KEY, useNotificationsReady, useUnread } from "../../lib/useNotifications";
import { Sheet } from "../Sheet";

const ICONS: Record<NotificationKind, LucideIcon> = { bills: CalendarClock, budget: Gauge, idle: PencilLine, summary: PieChart };
const SHEET_CLOSE_MS = 300;
const ADD_URL = "/?add=1";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Every reminder and warning, also the ones a phone missed. Hidden while the server cannot send any. */
export function NotificationBell({ className }: { className?: string }) {
  return useNotificationsReady() ? <BellButton className={className} /> : null;
}

function BellButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const unread = useUnread();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={clsx(
          "relative shrink-0 flex items-center justify-center size-11 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95 transition cursor-pointer",
          className,
        )}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-4.5 h-4.5 px-1 rounded-full bg-primary text-primary-foreground text-[11px] font-bold leading-4.5 text-center tabular-nums">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {/* The top bar's blur would trap the sheet inside the bar. */}
      {createPortal(
        <Sheet open={open} onClose={() => setOpen(false)} title="Notifications">
          <NotificationList onClose={() => setOpen(false)} />
        </Sheet>,
        document.body,
      )}
    </>
  );
}

function NotificationList({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const list = useInfiniteList<AppNotification>(["notifications", "list"], getNotifications);
  const { isLoading, isError } = list;

  // Seeing the list is reading it. The dots stay until it is opened again.
  useEffect(() => {
    if (isLoading || isError) return;
    markNotificationsRead().then(
      () => queryClient.setQueryData(UNREAD_KEY, 0),
      () => {},
    );
    return () => queryClient.removeQueries({ queryKey: ["notifications", "list"] });
  }, [isLoading, isError, queryClient]);

  if (isLoading) return <div className="h-40 rounded-xl bg-muted animate-pulse" aria-label="Loading" />;
  if (isError) return <p className="py-8 text-center text-sm text-destructive">Could not load your notifications.</p>;
  if (list.items.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Nothing yet. Bills and budget warnings will show here.</p>;
  }
  return (
    <>
      <ul className="-mx-2">
        {list.items.map((n) => (
          <Row key={n.id} item={n} onClose={onClose} />
        ))}
      </ul>
      {list.hasMore && (
        <button
          type="button"
          onClick={list.fetchMore}
          disabled={list.isFetchingMore}
          className="mt-2 w-full h-11 rounded-full bg-secondary text-secondary-foreground text-sm font-medium active:scale-95 transition cursor-pointer disabled:opacity-50"
        >
          {list.isFetchingMore ? "Loading..." : "Show older"}
        </button>
      )}
    </>
  );
}

function Row({ item, onClose }: { item: AppNotification; onClose: () => void }) {
  const pathname = usePathname();
  const Icon = ICONS[item.category] ?? Bell;
  const content = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className={clsx("block text-sm", item.read_at ? "font-medium" : "font-bold")}>{item.title}</span>
        <span className="block text-xs text-muted-foreground">{item.body}</span>
        <span className="block text-[11px] text-muted-foreground mt-0.5 tabular-nums">{when(item.created_at)}</span>
      </span>
      {!item.read_at && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="New" />}
    </>
  );
  const look = "w-full flex items-center gap-4 min-h-14 px-2 py-2 rounded-xl hover:bg-accent active:bg-muted transition-colors cursor-pointer";

  if (item.url === ADD_URL) {
    return (
      <li>
        <button
          type="button"
          onClick={() => {
            onClose();
            window.setTimeout(() => openQuickAdd(), SHEET_CLOSE_MS); // this sheet's history step goes first
          }}
          className={look}
        >
          {content}
        </button>
      </li>
    );
  }
  return (
    <li>
      <Link
        href={item.url}
        replace
        onClick={() => {
          if (pathname !== item.url) dropLayer();
          onClose();
        }}
        className={look}
      >
        {content}
      </Link>
    </li>
  );
}
