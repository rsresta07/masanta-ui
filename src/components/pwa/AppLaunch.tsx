"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { markNotificationsRead } from "../../api";
import { syncPush } from "../../lib/push";
import { openQuickAdd } from "../../lib/quickAddEvent";
import { useNotificationsReady } from "../../lib/useNotifications";

/**
 * Finishes what a tap outside the app started: ?add=1 (icon shortcut or reminder) opens the add sheet,
 * ?nid=… marks the tapped notification read. Mounted after EntrySheet, which must be listening.
 */
export function AppLaunch() {
  const queryClient = useQueryClient();
  const ready = useNotificationsReady();

  useEffect(() => {
    const url = new URL(window.location.href);
    const add = url.searchParams.has("add");
    const nid = url.searchParams.get("nid");
    if (!add && !nid) return;
    url.searchParams.delete("add");
    url.searchParams.delete("nid");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (add) openQuickAdd();
    if (nid) {
      markNotificationsRead(nid).then(
        () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        () => {},
      );
    }
  }, [queryClient]);

  useEffect(() => {
    if (!ready || !("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "PUSH_RECEIVED") void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      if (e.data?.type === "PUSH_SUBSCRIPTION_CHANGE") void syncPush(true);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void syncPush();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    document.addEventListener("visibilitychange", onVisible);
    void syncPush();
    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ready, queryClient]);

  return null;
}
