# Planner (Frontend)

Six tabs for looking further than this month, and two settings tabs that feed them.

API side: [Planner](https://github.com/rsresta07/masanta-api/blob/main/docs/planner.md).

---

## 1. Pages & Entry Points

| Tab | Address | Worked out by |
|---|---|---|
| Net worth | `/planner?tab=networth` (first) | API |
| What if | `/planner?tab=whatif` | Browser, [whatif.ts](../src/lib/whatif.ts). Saves nothing |
| Cash flow | `/planner?tab=cashflow` | API |
| Debts | `/planner?tab=debts` | Balances from the API; the payoff plan in the browser, [debt.ts](../src/lib/debt.ts) |
| Tags | `/planner?tab=tags` | API |
| Year | `/planner?tab=year` | Browser, from the months already loaded, [year.ts](../src/lib/year.ts) |
| Bills & income | `/settings?tab=recurring` | API |
| Limits | `/settings?tab=limits` | API |

---

## 2. Workflows

- **Debts** compares paying the smallest balance first with paying the highest interest first.
- **Year** can be a Nepali year or a fiscal year, from Shrawan to Ashadh, and can be saved as CSV. With [English months](./budget-and-months.md#nepali-or-english-months) there is only January to December.
- **Bills & income:** a new rule is added to the current month at once. Removing it leaves earlier months as they were.
- **Tags** are notes for something like a wedding or Dashain, and change no totals.

---

## 3. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `getNetWorth` | `GET /budget/networth` |
| `getCashFlow` | `GET /budget/cashflow` |
| `getDebts`, `saveDebt`, `deleteDebt` | `GET`, `POST /budget/debts`, `DELETE /budget/debts/:id` |
| `getTags`, `addTagEntry` | `GET`, `POST /budget/tags` |
| `getTagEntries`, `deleteTagEntry` | `GET /budget/tags/:tag`, `DELETE /budget/tags/entries/:id` |
| `getRecurringItems`, `createRecurringItem`, `deleteRecurringItem` | `GET`, `POST /budget/recurring`, `DELETE /budget/recurring/:id` |
| `getAllowances`, `setAllowance`, `deleteAllowance` | `GET`, `PUT`, `DELETE /budget/allowances` |
| `getWorkbookBucketCategories` | `GET /budget/bucket-categories`, to suggest categories for a limit |

---

## 4. Source Files Reference

* [src/app/planner/page.tsx](../src/app/planner/page.tsx)
* [src/components/planner/](../src/components/planner/NetWorthView.tsx): one file per tab
* [src/app/settings/page.tsx](../src/app/settings/page.tsx): bills and limits
