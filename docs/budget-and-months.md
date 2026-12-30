# Budget and Months (Frontend)

One month at a time, Nepali or English: what came in, what went out, and how it compares with the plan.

API side: [Months and budget](https://github.com/rsresta07/masanta-api/blob/main/docs/months-and-budget.md).

---

## 1. Pages & Entry Points

| Page | Shows |
|---|---|
| `/workbook` | One month: income, needs, wants, savings, limits, unusual spending. The current month first |
| `/workbook/edit?month=<id>` | Edit on that page: the budget and how to divide it, and corrections of what fills in by itself |
| `/history` | All months, with search and a filter by type |
| `/settings`, General | [Nepali or English months](#nepali-or-english-months), and the percentages of the current month |

---

## 2. State & Workflows

- **Names on screen:** `Fundamentals` is Needs, `Fun Bucket` is Wants, `Future You` is Savings. The API names never appear; [buckets.ts](../src/lib/buckets.ts) translates.
- **Saving a month** sends the whole month, so [MonthEditor.tsx](../src/components/MonthEditor.tsx) loads the newest copy first, and a part nobody changed is sent as it is by then.
- **Both pages fold:** every section is a `Fold` ([Fold.tsx](../src/components/Fold.tsx)) with its figure on the right. *Money left* unfolds the sum: started with, income, spent, savings, loans.
- **Editing** shows lines to read; a click opens one in a sheet. Nothing is kept until *Save*. Correcting a total leaves the single entries as they are.
- **Starting money** leaves out savings accounts and goals: it is what there was to spend.
- **Carry over** sets a month's start to what the month before left. Use it after correcting an older month.
- **Dates:** [bs.ts](../src/lib/bs.ts) has the same month table as the API and the phone app. Change all three together.

### Nepali or English months

The choice belongs to the budget, not to the person or the browser. It comes with the workspace as `calendar`; `useCalendar` reads it.

1. Only the owner can change it. Others see who can.
2. The page asks first. *Save a backup before changing* downloads one; the API also makes its own.
3. After the change the page reloads, because every page may still hold a month that no longer exists.
4. Whatever sends a month number or a due day (a month, a plan, a bill) also sends `calendar`. A tab from before the change gets a sentence that says to reload.

| Part | With English months |
|---|---|
| Date picker | Shows the English month, with the Nepali day small |
| Bills | The day and the month are English ones |
| Planner, Year | January to December. No fiscal year: it starts in the middle of July |

What moves where: [Months and budget](https://github.com/rsresta07/masanta-api/blob/main/docs/months-and-budget.md) in the API.

---

## 3. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `getBudgetWorkspace` | `GET /budget/months` |
| `createBudgetMonth`, `updateBudgetMonth` | `POST /budget/months`, `PUT /budget/months/:id` |
| `syncCarryOver` | `POST /budget/months/:id/carry-over` |
| `getBudgetHistory` | `GET /budget/history` |
| `getBudgetCalendar`, `setBudgetCalendar` | `GET`, `PUT /budget/calendar` |
| `createEntries` | `POST /entries`, to copy last month's income |
| `getInsights`, `getAllAllowances` | `GET /budget/insights`, `GET /budget/allowances` |

---

## 4. Source Files Reference

* [src/app/workbook/page.tsx](../src/app/workbook/page.tsx), [src/app/workbook/edit/page.tsx](../src/app/workbook/edit/page.tsx), [src/app/history/page.tsx](../src/app/history/page.tsx)
* [src/app/settings/page.tsx](../src/app/settings/page.tsx)
* [src/components/settings/CalendarCard.tsx](../src/components/settings/CalendarCard.tsx), [src/lib/useCalendar.ts](../src/lib/useCalendar.ts)
* [src/lib/bs.ts](../src/lib/bs.ts), [src/lib/buckets.ts](../src/lib/buckets.ts), [src/lib/money.ts](../src/lib/money.ts)
