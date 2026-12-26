# Notifications (Frontend)

Reminders on this device, and the list under the bell. Everything here stays hidden when the server has no Firebase settings.

API side: [Notifications](https://github.com/rsresta07/masanta-api/blob/main/docs/notifications.md).

---

## 1. Overview

```
Settings, at the top NotificationSettings   turn on, choose kinds, send a test
Header               NotificationBell       the list, and how many are unread
Every page           AppLaunch              refreshes after a push; marks an opened one read
public/sw.js                                shows a push, opens its page
```

There is one service worker. Do not add Firebase's own.

---

## 2. States of a device

| `pushState()` | Means |
|---|---|
| `on` | Allowed, and this device has a token |
| `off` | Not turned on here |
| `blocked` | Refused in the browser's settings; only the person can undo that |
| `needs-install` | An iPhone or iPad where the app is not on the Home Screen yet |
| `unsupported` | The browser can't |

---

## 3. Workflows

**Turning on**

1. A tap asks for permission. It must be a direct tap, or iPhones refuse.
2. Firebase is loaded, only now, and gives this device a token.
3. The token goes to the API. While notifications stay on, it is sent again at most every 15 minutes.

**Receiving:** `sw.js` shows the message and tells open pages to refresh. A tap opens the page with `?nid=<id>`, which marks it read.

**Turning off or signing out** removes the token here, in the API and at Firebase, so the next person on this device gets nothing of yours.

---

## 4. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `getPushConfig` | `GET /notifications/push/config` |
| `subscribePush`, `unsubscribePush`, `sendTestPush` | `POST /notifications/push/subscribe`, `/unsubscribe`, `/test` |
| `getNotifications`, `getUnreadCount` | `GET /notifications`, `GET /notifications/unread-count` |
| `markNotificationsRead` | `POST /notifications/:id/read` or `/read-all` |
| `getNotificationPrefs`, `setNotificationPref` | `GET`, `PUT /notifications/preferences` |

---

## 5. Source Files Reference

* [src/lib/push.ts](../src/lib/push.ts), [src/lib/useNotifications.ts](../src/lib/useNotifications.ts)
* [src/components/settings/NotificationSettings.tsx](../src/components/settings/NotificationSettings.tsx)
* [src/components/pwa/NotificationBell.tsx](../src/components/pwa/NotificationBell.tsx), [src/components/pwa/AppLaunch.tsx](../src/components/pwa/AppLaunch.tsx)
* [public/sw.js](../public/sw.js)
