"use client";

import { useEffect } from "react";

/** Registers the service worker that makes the app installable and lets it open offline. */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* installing is optional */
    });
  }, []);
  return null;
}
