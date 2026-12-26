# Offline and Install (Frontend)

The website can be installed like an app, opens without a connection, and keeps new entries until they can be sent.

---

## 1. Overview

```
public/sw.js        keeps pages, scripts and icons; never the API's answers
offlineQueue.ts     new entries waiting, in localStorage
OfflineSync         sends them, and shows what is waiting or was refused
pwa/InstallCard     offers to install; InstallGuideSheet shows the steps
manifest.ts         name, icons, shortcuts
```

---

## 2. Service worker

| Request | Answer |
|---|---|
| `/api/*` | Always the network. Money data is never cached |
| A page | Network first, then the last copy, then Home |
| `/_next/static/*`, `/icons/*` | The copy, then the network |

- After changing icons or cached files, raise the number in `CACHE`. Old caches are removed on the next visit.
- `next.config.ts` tells browsers never to cache `sw.js`, so a new one arrives on the next visit.
- During development it is registered as `/sw.js?dev=1`: notifications work, nothing is cached.

---

## 3. The offline queue

1. An entry saved without a connection goes to `offline-queue`.
2. `OfflineSync` tries when the page opens, when the connection returns, and every 30 seconds.
3. Entries go in order. A typed line is read again with fresh months, because the entry before it changed them.
4. When the server refuses one (400 to 499, except 401, 408 and 429), it moves to `offline-dropped` with the reason, and the page shows it. The newest 20 are kept.
5. Any other failure keeps the rest for later.

---

## 4. Current Scope & Limitations

- Amounts and lists are not stored, so a page opened offline has no figures. For a budget that works fully offline, use the [phone app](https://github.com/rsresta07/masanta-app).
- The queue is in one browser. Clearing the site's data removes entries that were not sent.
- If the connection breaks after the server saved an entry but before it answered, that entry can be sent twice.

---

## 5. Source Files Reference

* [public/sw.js](../public/sw.js), [src/components/PwaRegister.tsx](../src/components/PwaRegister.tsx)
* [src/lib/offlineQueue.ts](../src/lib/offlineQueue.ts), [src/components/OfflineSync.tsx](../src/components/OfflineSync.tsx)
* [src/lib/installPrompt.ts](../src/lib/installPrompt.ts), [src/lib/install.ts](../src/lib/install.ts), [src/lib/device.ts](../src/lib/device.ts)
* [src/components/pwa/InstallCard.tsx](../src/components/pwa/InstallCard.tsx), [src/components/pwa/InstallGuideSheet.tsx](../src/components/pwa/InstallGuideSheet.tsx)
* [src/app/manifest.ts](../src/app/manifest.ts)
