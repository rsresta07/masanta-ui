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

---

## 3. DOMAIN MODEL (Budget Tracker)

The system mirrors the `Budget Tracking.xlsx` workbook structure:

| Concept | Description |
|---|---|
| **Nepali Month** | A real Bikram Sambat month (29–32 days, e.g. `Mangsir 2083` = 17 Nov → 15 Dec 2026). Created automatically by the API; the user never types names or dates. Starting balance and account balances carry over from the previous month and can be corrected in the UI |
| **Bucket** | One of `Fundamentals` (40%), `Fun Bucket` (40%), `Future You` (20%) |
| **Category Expense** | A named expense belonging to a bucket within a month |
| **Bank / Wallet Balance** | Per-account balances (`Cash`, `eSewa`, `LSL`, `PCBL`, `Khalti`, `GFIL`) |
| **Savings Plan** | A goal with `name`, `target_amount`, `collected_total`, `type`, `remarks` |
| **Prediction** | Weighted moving-average next-month forecast computed from all stored months |

---

## 4. API CONTRACT (from `budget-predictor-api`)

| Endpoint | Method | Purpose |
|---|---|---|
| `/login` | POST | JWT auth |
| `/transactions` | GET/POST/DELETE | Legacy per-transaction CRUD |
| `/transactions/bulk` | POST | Bulk CSV import |
| `/budget/months` | GET | Full workspace: months + plan + prediction |
| `/budget/months` | POST | Add a Nepali month (`bs_year` + `bs_month` 1–12, both optional; default = month after the latest). Name/dates come from the BS calendar |
| `/budget/calendar` | GET | Selectable Nepali months (18 back → next month) with `exists` flag |
| `/budget/months/:id/carry-over` | POST | Reset a month's starting balance to the previous month's closing balance |
| `/budget/months/:id` | PUT | Update income, budget, expenses, accounts |
| `/budget/import-xlsx` | POST | Import `Budget Tracking.xlsx` into DB |
| `/xlsx/predict` | GET | Parse workspace xlsx and return prediction |
