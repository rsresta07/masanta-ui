# Budget and Months (Frontend)

One Nepali month at a time: what came in, what went out, and how it compares with the plan.

API side: [Months and budget](https://github.com/rsresta07/masanta-api/blob/main/docs/months-and-budget.md).

---

## 1. Pages & Entry Points

| Page | Shows |
|---|---|
| `/workbook` | One month: income, needs, wants, savings, limits, unusual spending. The current month first |
| `/history` | All months, with search and a filter by type |
| `/settings`, General | Budget, starting balance and percentages of the current month |

---

## 2. State & Workflows

- **Names on screen:** `Fundamentals` is Needs, `Fun Bucket` is Wants, `Future You` is Savings. The API names never appear; [buckets.ts](../src/lib/buckets.ts) translates.
- **Saving a month** sends the whole month, so start from the newest copy.
- **Starting money** leaves out savings accounts and goals: it is what there was to spend.
- **Carry over** sets a month's start to what the month before left. Use it after correcting an older month.
- **Nepali dates:** [bs.ts](../src/lib/bs.ts) has the same month table as the API and the phone app. Change all three together.

---

## 3. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `getBudgetWorkspace` | `GET /budget/months` |
| `createBudgetMonth`, `updateBudgetMonth` | `POST /budget/months`, `PUT /budget/months/:id` |
| `syncCarryOver` | `POST /budget/months/:id/carry-over` |
| `getBudgetHistory` | `GET /budget/history` |
| `getBudgetCalendar` | `GET /budget/calendar` |
| `createEntries` | `POST /entries`, to copy last month's income |
| `getInsights`, `getAllAllowances` | `GET /budget/insights`, `GET /budget/allowances` |

---

## 4. Source Files Reference

* [src/app/workbook/page.tsx](../src/app/workbook/page.tsx), [src/app/history/page.tsx](../src/app/history/page.tsx)
* [src/app/settings/page.tsx](../src/app/settings/page.tsx)
* [src/lib/bs.ts](../src/lib/bs.ts), [src/lib/buckets.ts](../src/lib/buckets.ts), [src/lib/money.ts](../src/lib/money.ts)
