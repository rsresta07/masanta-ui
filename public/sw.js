// The app's only service worker: offline shell, push notifications, and what a tap on them opens.
// Static assets are cached, pages fall back to the last copy, the API is never cached.
const CACHE = "budget-shell-v3";
// `next dev` registers /sw.js?dev=1: push works there, but nothing is cached, so edits show at once.
const DEV = new URL(self.location.href).searchParams.has("dev");

self.addEventListener("install", (e) => {
  self.skipWaiting();
  if (!DEV) e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/icons/icon-192.png", "/icons/badge-96.png"])));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => DEV || k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function keep(req, res) {
  if (res.ok && !res.redirected) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (DEV || req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // money data is never cached

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => (url.search ? res : keep(req, res)))
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("/")))
        .then((res) => res || Response.error()),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => keep(req, res))));
  }
});

// ---- push ----
// Firebase delivers { data: { title, body, url, tag, nid } }. Every push must show something: iPhones
// cancel the subscription of an app that stays silent.
self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data?.json()?.data ?? {};
  } catch {
    // Not from our server; shown with the fallback text below.
  }
  const { title = "Budget Predictor", body = "Open the app to see what is new.", url = "/", tag = "", nid = "" } = data;
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body,
        ...(tag && { tag, renotify: true }),
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        data: { url, nid },
      }),
      tellPages("PUSH_RECEIVED"),
    ]),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const { url = "/", nid = "" } = e.notification.data ?? {};
  const target = new URL(url, self.location.origin);
  if (target.origin !== self.location.origin) return;
  if (nid) target.searchParams.set("nid", nid); // the page marks it read
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (pages) => {
      const page = pages[0];
      if (!page) return self.clients.openWindow(target.href);
      await page.focus().catch(() => {});
      return page.navigate(target.href).catch(() => self.clients.openWindow(target.href));
    }),
  );
});

// The browser replaced this device's subscription; only a page can register the new one.
self.addEventListener("pushsubscriptionchange", (e) => e.waitUntil(tellPages("PUSH_SUBSCRIPTION_CHANGE")));

function tellPages(type) {
  return self.clients
    .matchAll({ type: "window", includeUncontrolled: true })
    .then((pages) => pages.forEach((p) => p.postMessage({ type })));
}
