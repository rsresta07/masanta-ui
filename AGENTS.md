# AGENTS.md — Frontend (`budget-predictor-next`)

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

- **F-1** Every component using hooks, browser APIs (`localStorage`, `window`), or event handlers MUST have `"use client";` as its first line.
- **F-2** Guard `localStorage`/`window` access with `typeof window !== "undefined"` for SSR safety.
- **F-3** All API types and `axios` calls are centralized in `src/api.ts`. No raw `fetch`/`axios` calls in components.
- **F-4** Use semantic design tokens (`bg-background`, `text-foreground`, `bg-card`, `border-border`, `text-primary`, etc.) from `globals.css`. Never hardcode hex or raw oklch values in components.
- **F-5** Do not import `next/font/google` — fonts are defined via `--font-sans` and `--font-mono` CSS variables in `globals.css`.
- **F-6** Follow `DESIGN.md` for all layout, spacing, container, typography, and interaction decisions.
- **F-7** Verify every change with `npm run lint && npm run build` from `budget-predictor-next/`.
- **F-8** Tooltips (hover, focus or tap-to-toggle info popovers) open after a 250 ms delay (acceptable range 200–300 ms) and close immediately on mouse-leave or blur; a tap/click opens at once. Keep the delay in a named constant, never an inline literal, and keep every tooltip reachable by keyboard focus (`aria-label`, `role="tooltip"`).
- **F-9** Bucket targets come only from `bucketTargets()` (`src/lib/buckets.ts`). Future You deposits are never counted as spending in totals, forecasts or alerts.
- **F-10** "Spent" is Fundamentals + Fun; "Saved" is Future You. Show them as separate figures and never add Saved into an expense total. Use `splitExpenses` / `monthFigures` from `src/lib/money.ts` instead of summing `expenses` by hand. Left = carry-over + income - spent - saved.

---

## 3. DOMAIN MODEL (Budget Tracker)

The system mirrors the `Budget Tracking.xlsx` workbook structure:

| Concept | Description |
|---|---|
| **Nepali Month** | A real Bikram Sambat month (29–32 days, e.g. `Mangsir 2083` = 17 Nov → 15 Dec 2026). Created automatically by the API; the user never types names or dates. Starting balance and account balances carry over from the previous month and can be corrected in the UI |
| **Bucket** | One of `Fundamentals`, `Fun Bucket`, `Future You` with percentages that sum to 100 (default 40/40/20). **Future You** is that percentage of all the money (starting balance + income). **Fundamentals** and **Fun** split the month's spending `budget` in the ratio of their percentages (30/30 = half each). Future You expenses are savings, not spending. Always compute targets with `bucketTargets` in `src/lib/buckets.ts`; never `budget * pct` |
| **Category Expense** | A named expense belonging to a bucket within a month |
| **Bank / Wallet Balance** | Per-account balances (`Cash`, `eSewa`, `LSL`, `PCBL`, `Khalti`, `GFIL`), each held in a `currency` (default NPR). Income, expenses and budgets are always NPR; foreign balances are converted with `rates` for totals |
| **Savings Plan** | A goal with `name`, `target_amount`, `collected_total`, `type`, `remarks` |
| **Prediction** | Weighted moving-average next-month forecast computed from all stored months |

---

## 4. API CONTRACT (from `budget-predictor-api`)

| Endpoint | Method | Purpose |
|---|---|---|
| `/login` | POST | JWT auth |
| `/transactions` | GET/POST/DELETE | Legacy per-transaction log. GET is paged: `page`, `limit` (max 20), `search`, `category`; answers `{items,total,page,limit,has_more,summary}` like every list endpoint |
| `/transactions/totals` | GET | Top category totals for the charts |
| `/categories` | GET | Paged categories with `summary` (`total_tracked`, `default_count`, `custom_count`) |
| `/budget/savings` | GET/POST | Savings goals (paged GET with `summary`). Saving a month moves a goal named like a Future You expense by the change in that expense |
| `/transactions/preview` | POST | CSV headers, sample rows and a guessed column mapping |
| `/transactions/bulk` | POST | Bulk CSV import; optional `date_col`, `desc_col`, `amount_col`, `has_header` form fields; skips duplicates and returns `imported_count`, `duplicate_count`, `invalid_count` |
| `/budget/months` | GET | Full workspace: months + plan + prediction |
| `/budget/months` | POST | Add a Nepali month (`bs_year` + `bs_month` 1–12, both optional; default = month after the latest). Name/dates come from the BS calendar |
| `/budget/calendar` | GET | Selectable Nepali months (18 back → next month) with `exists` flag |
| `/budget/months/:id/carry-over` | POST | Reset a month's starting balance to the previous month's closing balance |
| `/budget/months/:id` | PUT | Update income, budget, expenses, accounts |
| `/budget/recurring` | GET/POST | Recurring rent/salary/subscriptions with `frequency` (weekly/monthly/quarterly/yearly), `due_day`, `due_month`; responses add `monthly_cost` and `next_due`; POST also applies the rule once to the current month |
| `/budget/allowances` | GET/PUT/DELETE | Per-category monthly limit with optional rollover; GET returns current-month `carry_in`, `spent`, `available`, `remaining` |
| `/budget/insights` | GET | Spending anomalies (categories 30% above their usual) and month pace for the current month |
| `/budget/rates` | GET | NPR per unit of each currency (Nepal Rastra Bank, fallback open.er-api.com), cached 12 h; `?refresh=1` forces a fetch. The workspace response also carries `rates` |
| `/budget/debts` | GET/POST | Debts (POST upserts by name and records the balance for the current Nepali month) |
| `/budget/debts/:id` | DELETE | Remove a debt |
| `/budget/networth` | GET | Account balances plus savings-goal money (`savings`, rebuilt per month from `savings_ledger`) minus debts for up to 12 months, oldest first |
| `/budget/cashflow` | GET | Recurring income and bills from today to the end of next month with a running balance |
| `/budget/tags` | GET/POST | Tag totals / add a tagged spend entry |
| `/budget/tags/:tag` | GET | Entries for one tag |
| `/budget/tags/entries/:id` | DELETE | Remove a tag entry |
| `/import/backup` | POST | Restore a JSON backup (`?mode=merge` default, or `replace`) |
| `/export` | GET | `?format=json` full backup or `?format=csv` ledger, sent as a download |
| `/budget/recurring/:id` | DELETE | Remove a recurring rule |
| `/budget/import-xlsx` | POST | Import `Budget Tracking.xlsx` into DB |
| `/xlsx/predict` | GET | Parse workspace xlsx and return prediction |
