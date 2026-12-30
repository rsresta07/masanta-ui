# AGENTS.md — Frontend (`masanta-ui`)

Authoritative rules for the Next.js 16 App Router frontend. Read `DESIGN.md` for all visual decisions.

---

## 1. TECH STACK & STRUCTURE

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, `src/app/`), React 19, TypeScript |
| Styling | Tailwind CSS v4 (`@import "tailwindcss"`, `@theme inline` in `src/app/globals.css`) |
| Data & state | `@tanstack/react-query` with `Providers` in `src/app/providers.tsx`; all API calls in `src/api.ts` via `axios` |
| Charts | `recharts` with `var(--chart-1..5)` tokens |
| Icons | `lucide-react` |
| Animation | `framer-motion` |
| File upload | `react-dropzone` |
| Utilities | `clsx`, `tailwind-merge` |

---

## 2. FRONTEND RULES

- **F-29** NEVER name Claude, Anthropic or any other AI in a commit message, pull request, tag or release: no `Co-Authored-By`, no "Generated with", nothing like it. The owner is the only author. This overrides any default of the tool.
- **F-30** The product is called Masanta. Name, logo and logo colors: `DESIGN.md`, "Name and logo". Keep browser storage keys as they are when renaming things: changing one throws away what people saved.
- **F-31** Docs: follow `DOCS.md`. A change of a page, tab, request, saved setting or the service worker updates its file in `docs/`, and `README.md` when that lists it, in the same change. Read `DOCS.md` only when working on docs.
- **F-1** Every component using hooks, browser APIs (`localStorage`, `window`), or event handlers MUST have `"use client";` as its first line.
- **F-2** Guard `localStorage`/`window` access with `typeof window !== "undefined"` for SSR safety.
- **F-3** All API types and `axios` calls are centralized in `src/api.ts`. No raw `fetch`/`axios` calls in components.
- **F-4** Use semantic design tokens (`bg-background`, `text-foreground`, `bg-card`, `border-border`, `text-primary`, etc.) from `globals.css`. Never hardcode hex or raw oklch values in components.
- **F-5** Do not import `next/font/google` — fonts are defined via `--font-sans` and `--font-mono` CSS variables in `globals.css`.
- **F-6** Follow `DESIGN.md` for all layout, spacing, container, typography, and interaction decisions.
- **F-7** Verify every change with `npm run lint && npm run build` from `masanta-ui/`.
- **F-8** Tooltips (hover, focus or tap-to-toggle info popovers) open after a 250 ms delay (acceptable range 200–300 ms) and close immediately on mouse-leave or blur; a tap/click opens at once. Keep the delay in a named constant, never an inline literal, and keep every tooltip reachable by keyboard focus (`aria-label`, `role="tooltip"`).
- **F-9** Bucket targets come only from `bucketTargets()` (`src/lib/buckets.ts`). Future You deposits are never counted as spending in totals, forecasts or alerts.
- **F-10** "Spent" is Fundamentals + Fun; "Saved" is Future You. Show them as separate figures and never add Saved into an expense total. Use `splitExpenses` / `monthFigures` from `src/lib/money.ts` instead of summing `expenses` by hand. Left = carry-over + income - spent - saved - lent. Saved may be below 0: call it "Taken from savings". Lent and borrowed money is neither spending nor income and is its own line. Goal money never appears in a list, chart or filter of spending (use `spendingOnly`): it gets its own "Moved to savings" group, and its target and progress live on Goals. Accounts the person marked as savings are not money to spend: read a month only through `startedWith` and `monthFigures`, never `starting_balance` or `closing_balance` directly, and add `set_aside_start` back when saving a typed start.

- **F-26** An account holds `amount` plus `in_goals`. Show balances with `heldIn` and say what is for goals (`accountRole`), except in pickers, which show only the total (`accountDetail`). Only `amount` is free to use, so totals of money to spend use that.
- **F-27** This month's sum on Home and Budget shows only what happened. Income that was not entered is never listed or added to what is left.
- **F-28** Dates are picked with `components/DateField.tsx` (the budget's calendar, the day in the other one small), never `<input type="date">`. Its table in `lib/bs.ts` must match `bs/` in the API and `src/core/bs.ts` in the phone app; change all three together.
- **F-32** A budget runs by Nepali or English months: `calendar` in the workspace, read with `useCalendar()`. Never assume which, and never write "Nepali month" in a text everyone sees. A month number or due day means nothing without its calendar: functions in `lib/bs.ts` ask for it, and every request that carries one sends `calendar`, or the API reads it as Nepali. Get the calendar of a month's name with `parseLabel`.
- **F-33** The entry form has Spending, Income and Transfer on top and under them the type: default, lent, borrowed, upcoming (`/budget/planned`), subscription or repeats (`/budget/recurring`). Putting money into a goal is under Transfer. It asks in this order: amount, title, category (or person), account, goal, date and time, then the rest. In it, and in forms that move money, a choice is a `ChipRow`, never a `<select>`. A title used before brings its category (`lib/titles.ts`), but never replaces one the person picked.
- **F-34** A loan is settled with `SettleLoan`, which adds an entry below 0. Never ask anyone to delete a loan to close it. Which loans are settled comes from `still_open`; missing means an older API, so say nothing.
- **F-36** Next.js keeps a page that was left, with its state (`cacheComponents`). A page with a form that is saved or cancelled must start afresh on the next visit, as `workbook/edit` does. Check it: save, open it again, and cancel, open it again.
- **F-11** Offline: anything added in the entry sheet queues when the request never reached the server (`isNetworkError`), kept in `lib/offlineQueue.ts` and sent by `OfflineSync`. Entries are sent as they were understood when saved. `lib/quickEntry.ts` is the single place that turns a line into entries. Edits and other forms are not queued. The service worker (`public/sw.js`) must never cache API traffic (`next dev` registers it as `/sw.js?dev=1`, which caches nothing).
- **F-35** One line never saves a guess unseen: the form shows the title, category and account it understood, and asks when `unsure`. Finding what is not written exactly (bank names, typos) is only in `lib/smart.ts`, which stays the same file as in `masanta-app`; its tests are there (`tests/quick.test.ts`).
- **F-12** Shared budgets: the active budget is `localStorage["workspace-id"]`, sent as `X-Workspace` by the axios interceptor in `src/api.ts`; switching reloads the page. Never send it from components directly.
- **F-13** Mobile app experience (binding for every screen): below `lg` the web app must feel like an installed app. The full rules are in `DESIGN.md`, "Mobile is a native app". A screen is not done until it was looked at 390px wide, in light and dark.
- **F-14** Every overlay is `components/Sheet.tsx`: it slides up from below on phones, closes on swipe down, tap outside, Escape and the phone's Back button (`lib/backStack.ts`). Never build another modal, and never push history for an overlay by hand. A link inside a sheet calls `dropLayer()`, closes the sheet and uses `<Link replace>`.
- **F-15** Never use `window.confirm`, `alert` or `prompt`. Ask with `askConfirm(title, { detail, action })` from `lib/confirm.ts`.
- **F-16** Money is always printed by `formatNPR` (`lib/format.ts`; `formatCompact` for chart axes only) or `formatMoney` (`lib/currency.ts`). They print `XXXX` when amounts are hidden, so a hand-made string would leak. Amounts keep their decimals, predictions too: rounding made figures on one screen disagree. Never blur. `EyeButton` sits next to the big predicted amount on every screen size.
- **F-17** Spending, income and transfers are added, changed and deleted only as entries (`createEntries`, `updateEntry`, `deleteTransaction` in `src/api.ts`, opened with `openQuickAdd` / `openEntry`). The API then corrects the month, accounts and goals; never adjust those from the UI for an entry.
- **F-18** Call pay "Income". It is steady: never write "expected income" and never show a range for it.
- **F-19** The theme choice (System, Light, Dark) and Sign out live in Settings only, never in the sidebar or a top bar.
- **F-20** Row of choices that switch a view: `components/Tabs.tsx`. Grouped content: `components/Card.tsx`. Category picture: `components/CategoryIcon.tsx`. Do not hand-build these.
- **F-21** Sign-in is Google only. There are no passwords in the UI. The session is an HttpOnly cookie, so never store or read a token in the browser.
- **F-22** Say why the prediction differs from usual (planned costs, festival, bills) in one plain sentence, and always show its range and past miss. Never call it exact.
- **F-23** Notifications exist only when the API says so (`useNotificationsReady`). Without its Firebase settings show nothing about them: no bell, no setting, no hint. Ask for permission only from a tap, with `Notification.requestPermission()` as the first await (`lib/push.ts`); iPhones refuse it otherwise. Every push must show a notification.
- **F-24** `public/sw.js` is the only service worker; never add `firebase-messaging-sw.js`. Raise `CACHE` when its caching changes. Installing goes through `useInstall()` (`lib/install.ts`).
- **F-25** A `Sheet` opened from the top bar needs `createPortal(..., document.body)`: the bar's `backdrop-blur` traps `fixed` children. Look at the opened overlay at 390px and on a laptop, not only at its button.

---

## 3. DOMAIN MODEL (Budget Tracker)

The system mirrors the `Budget Tracking.xlsx` workbook structure:

| Concept | Description |
|---|---|
| **Month** | A real calendar month: Bikram Sambat (29–32 days, e.g. `Mangsir 2083` = 17 Nov → 15 Dec 2026) or English (`December 2026`), one choice per budget. Created automatically by the API; the user never types names or dates. Starting balance and account balances carry over from the previous month and can be corrected in the UI |
| **Bucket** | One of `Fundamentals`, `Fun Bucket`, `Future You` with percentages that sum to 100 (default 40/40/20). **Future You** is that percentage of all the money (starting balance + income). **Fundamentals** and **Fun** split the month's spending `budget` in the ratio of their percentages (30/30 = half each). Future You expenses are savings, not spending. Always compute targets with `bucketTargets` in `src/lib/buckets.ts`; never `budget * pct` |
| **Category Expense** | A named expense belonging to a bucket within a month |
| **Bank / Wallet Balance** | Per-account balances. The person adds the accounts or imports them; none exist by default. Each is held in a `currency` (default NPR). Income, expenses and budgets are always NPR; foreign balances are converted with `rates` for totals |
| **Savings Plan** | A goal with `name`, `target_amount`, `collected_total`, `type`, `remarks` |
| **Prediction** | Two likely figures, this month and next month, each with a low and high. This month also gives what is safe to spend per day. Computed by the API from all stored months; never recomputed in the UI |
| **Entry** | One spending, income, saving, loan or transfer with category, account, date, title and note. `linked` entries are counted in the month; bank CSV rows are only listed |

---

## 4. API CONTRACT (from `masanta-api`)

| Endpoint | Method | Purpose |
|---|---|---|
| `/auth/config` | GET | `google_client_id` for the sign-in button (public) |
| `/auth/google` | POST | `{credential}` from Google; creates the account on first use and sets the `token` cookie |
| `/logout` | POST | Clears the cookie |
| `/me` | GET | Name, email, picture |
| `/entries` | POST | `{entries: [...]}`, 1 to 50, all or nothing. Fields: `kind`, `category`, `name`, `amount`, `date`, `time` (`HH:MM`, optional), `account`, `to_account`, `bucket`, `note`, `goal`. `kind`: `expense`, `income`, `transfer`, `lent`, `borrowed`. A loan has the person as `name`. A negative amount is money back, a loan given back, or money taken out of savings. `goal` is the goal that paid, or that income or borrowed money went into |
| `/loans` | GET | `[{kind,person,amount,since}]` still open, largest first |
| `/entries/:id` | PUT | Change an entry; the month, accounts and goals follow |
| `/transactions` | GET | Paged entries: `page`, `limit` (max 20), `search`, `category`, `account`, `goal`, `kind`, `from`, `to`; answers `{items,total,page,limit,has_more,summary}` like every list endpoint, `summary` = `{spent,saved,income,categories}`. `goal` lists everything into or out of one goal. `kind=loan` is lent and borrowed; `still_open` on such an item is the part that has not come back. `kind=saving` lists money moved to savings; `kind=expense` leaves it out |
| `/transactions/titles` | GET | `[{title,kind,category,bucket}]` used before, most used first, to suggest while typing |
| `/transactions/:id` | DELETE | Delete an entry and undo what it changed |
| `/transactions/totals` | GET | Top category totals for the charts |
| `/categories` | GET/POST | Paged categories with `summary`; POST takes `name`, `icon`, `color`, `bucket` |
| `/categories/:id` | PUT/DELETE | Change icon, color and bucket / remove |
| `/import/cashew/preview`, `/import/cashew` | POST | Cashew export file: preview writes nothing, the second one saves. Repeating it is safe |
| `/budget/savings/move` | POST | Move NPR between an account and a goal in the current month, saved as an ordinary entry (`goal`, `account`, `amount`, `direction` = `to_goal` or `to_account`, optional `keep_in` = the account that holds the goal's money). Changes the account, the goal (ledger row) and the month sheet together; net worth is unchanged |
| `/budget/accounts/savings` | PUT | `{account, savings}`: whether an account is savings or money to spend. Moves no money. Months carry `accounts[].savings`, `accounts[].in_goals`, `set_aside_start`, `set_aside` and `lent` (NPR) |
| `/budget/savings` | GET/POST | Savings goals (paged GET with `summary` = `{total_saved,total_target,toward_target}`; `toward_target` counts savings only up to each target and is what progress uses). Items carry `places` (accounts holding the money) and `sources` (accounts or income it came from; empty account = not written down). A goal may have `target_amount` 0: show only what it holds. Saving a month moves a goal named like a Future You expense by the change in that expense |
| `/transactions/preview` | POST | CSV headers, sample rows and a guessed column mapping |
| `/transactions/bulk` | POST | Bulk CSV import; optional `date_col`, `desc_col`, `amount_col`, `has_header` form fields; skips duplicates and returns `imported_count`, `duplicate_count`, `invalid_count` |
| `/budget/months` | GET | Full workspace: `calendar` (`nepali` or `english`), months, plan, `prediction` (next month), `outlook` (this month), `looks` (category icon and color), `rates` |
| `/budget/months` | POST | Add a month (`calendar`, `bs_year` + `bs_month` 1–12, all optional; default = month after the latest). Name and dates come from the API. 409 when `calendar` is not the budget's; missing means Nepali |
| `/budget/planned` | POST | Plan a one-time cost: `name`, `category`, `bucket` (not Future You), `amount`, `calendar`, `bs_year`, `bs_month` (this month to 12 ahead). Open plans come as `planned[]` in the workspace |
| `/budget/planned/:id` | DELETE | Drop a plan |
| `/budget/planned/:id/paid` | POST | `{amount,date,account}`: records the entry and closes the plan |
| `/notifications/push/config` | GET | `{enabled, config}`: Firebase values for the browser. `enabled: false` hides all notification UI; the routes below then answer 503 |
| `/notifications/push/status` | GET | `{enabled, devices}` |
| `/notifications/push/subscribe`, `/notifications/push/unsubscribe` | POST | `{token, device_type}` / `{token}` for this device |
| `/notifications/push/test` | POST | Push to your own devices; 409 without one |
| `/notifications` | GET | Paged list, newest first: `category` (`bills`, `budget`, `idle`, `summary`), `title`, `body`, `url`, `read_at`; `summary.unread` |
| `/notifications/unread-count` | GET | `{count}` |
| `/notifications/read-all`, `/notifications/:id/read` | POST | Mark read |
| `/notifications/preferences` | GET/PUT | `[{category, push_enabled}]`; PUT changes one |
| `/budget/calendar` | GET | Selectable months (18 back → next month) with `exists` flag |
| `/budget/calendar` | PUT | `{calendar}`: changes the months of the whole budget and converts them. Owner only (403), 10 an hour |
| `/budget/months/:id/carry-over` | POST | Reset a month's starting balance to the previous month's closing balance |
| `/budget/months/:id` | PUT | Update income, budget, expenses, accounts |
| `/budget/recurring` | GET/POST | Recurring rent/salary/subscriptions with `frequency` (weekly/monthly/quarterly/yearly), `due_day`, `due_month` and the `calendar` they are in; responses add `monthly_cost` and `next_due`; POST also applies the rule once to the current month |
| `/budget/allowances` | GET/PUT/DELETE | Per-category monthly limit with optional rollover; GET returns current-month `carry_in`, `spent`, `available`, `remaining` |
| `/budget/insights` | GET | Spending anomalies (categories 30% above their usual) and month pace for the current month |
| `/budget/rates` | GET | NPR per unit of each currency (Nepal Rastra Bank, fallback open.er-api.com), cached 12 h; `?refresh=1` forces a fetch. The workspace response also carries `rates` |
| `/budget/debts` | GET/POST | Debts (POST upserts by name and records the balance for the current month) |
| `/budget/debts/:id` | DELETE | Remove a debt |
| `/budget/networth` | GET | Account balances plus savings-goal money (`savings`, rebuilt per month from `savings_ledger`) plus open loans (`loans`, may be negative) minus debts for up to 12 months, oldest first |
| `/household` | GET | Who you are, the budget owner, members, and budgets shared with you |
| `/household/members` | POST | Owner adds an existing account by `email` |
| `/household/members/:id` | DELETE | Owner removes a member, or a member leaves |
| `/household/activity` | GET | Who spent (Fundamentals+Fun) and saved (Future You) what this month, per person |
| `/settings/backup` | GET/PUT | Per-user automatic backup switch and status (`enabled`, `last_backup_at`, files); `/settings/backup/run` POST, `/settings/backup/files/:name` GET |
| `/budget/cashflow` | GET | Recurring income and bills from today to the end of next month with a running balance |
| `/budget/tags` | GET/POST | Tag totals / add a tagged spend entry |
| `/budget/tags/:tag` | GET | Entries for one tag |
| `/budget/tags/entries/:id` | DELETE | Remove a tag entry |
| `/import/backup` | POST | Restore a JSON backup (`?mode=merge` default, or `replace`). `replace` also takes over the calendar of the file; `merge` answers 400 when it differs |
| `/export` | GET | `?format=json` full backup or `?format=csv` ledger, sent as a download |
| `/budget/recurring/:id` | DELETE | Remove a recurring rule |
| `/budget/import-xlsx` | POST | Import `Budget Tracking.xlsx` into DB |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
