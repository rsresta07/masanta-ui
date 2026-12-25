"use client";

import { useEffect } from "react";

/** Registers the service worker: installing, opening offline, and push. `next dev` gets push without the caching. */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const url = process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?dev=1";
    navigator.serviceWorker.register(url, { updateViaCache: "none" }).catch(() => {
      /* the app works without it */
    });
  }, []);
  return null;
}
