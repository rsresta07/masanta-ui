# App Shell (Frontend)

The frame around every page: who is signed in, navigation, the add button, and how pages load data.

API side: [API basics](https://github.com/rsresta07/masanta-api/blob/main/docs/api-basics.md).

---

## 1. Overview

```
src/app/layout.tsx
└── Providers                  one QueryClient; redraws everything when amounts are hidden
    └── AppShell
        ├── Login              shown instead of everything until signed in
        ├── sidebar / top and bottom bar
        ├── WorkspaceSwitcher  whose budget is open
        ├── NotificationBell
        ├── <page>
        ├── EntrySheet         add or change an entry, from anywhere
        ├── MoreSheet          the other pages, on a phone
        ├── ConfirmSheet       "Are you sure?"
        └── OfflineSync        sends entries made offline
```

- **Computer:** a sidebar that can be collapsed.
- **Phone:** a bar at the bottom with Home, Transactions, add, Budget and More.

---

## 2. Loading data

All requests are functions in [src/api.ts](../src/api.ts), used through React Query. After a change, a page invalidates the first part of the key; every longer key goes with it.

| Key starts with | Holds |
|---|---|
| `budget-workspace` | Months, forecast, goals, planned costs, category looks, rates. Most pages use it |
| `budget-history`, `budget-calendar` | Past months, months that can be opened |
| `transactions`, `loans` | Entries |
| `savings` | Goals |
| `recurring`, `allowances`, `insights` | Bills, limits, unusual spending |
| `networth`, `cashflow`, `debts`, `tags`, `tag-entries` | Planner |
| `rates` | Exchange rates |
| `household`, `household-activity` | Sharing |
| `backup-settings` | Automatic backups |
| `push-config`, `notifications` | Notifications |
| `auth-me`, `google-client-id` | Sign-in |

Lists load page by page with [useInfiniteList](../src/lib/useInfiniteList.ts). `errorMessage()` turns a failed request into a sentence to show.

---

## 3. Opening things from anywhere

| Call | Opens |
|---|---|
| `openQuickAdd(kind?, date?)` | The add sheet |
| `openEntry(entry)` | The same sheet, filled with an entry |
| `/?add=1` | The add sheet, from a notification or an icon shortcut |

Sheets and dialogs put a step in the browser's history ([backStack.ts](../src/lib/backStack.ts)), so Back closes them first.

---

## 4. Saved in this browser

| `localStorage` key | Holds |
|---|---|
| `theme` | `light` or `dark`; nothing means the device's choice |
| `hide-amounts` | `1` while amounts are hidden (Alt+B, or the eye) |
| `last-user-id` | Lets the app open offline |
| `workspace-id` | The shared budget that is open |
| `offline-queue`, `offline-dropped` | Entries waiting, and entries the server refused |
| `push-token`, `push-synced-at` | This device's notifications |

Also: the last account used (`qe-expense-account`), saved lines (`quick-templates`), and until when the install card stays away (`install-snoozed-until`). The sign-in session is not here: it is a cookie that scripts can't read.

---

## 5. Source Files Reference

* [src/app/layout.tsx](../src/app/layout.tsx), [src/app/providers.tsx](../src/app/providers.tsx)
* [src/components/AppShell.tsx](../src/components/AppShell.tsx), [src/components/MoreSheet.tsx](../src/components/MoreSheet.tsx)
* [src/components/Sheet.tsx](../src/components/Sheet.tsx), [src/components/ConfirmSheet.tsx](../src/components/ConfirmSheet.tsx)
* [src/api.ts](../src/api.ts)
* [src/lib/prefs.ts](../src/lib/prefs.ts), [src/lib/privacy.ts](../src/lib/privacy.ts): theme, hidden amounts
* [src/app/globals.css](../src/app/globals.css): colors, explained in [DESIGN.md](../DESIGN.md)
