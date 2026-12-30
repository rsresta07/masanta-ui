# Home and Forecast (Frontend)

Home answers three questions: how will this month end, what can I still spend, and what will next month cost. Insights shows where the money went.

API side: [Forecast](https://github.com/rsresta07/masanta-api/blob/main/docs/forecast.md).

---

## 1. Overview

```
/  (src/app/page.tsx)
├── Welcome            for someone without data yet
├── MonthTiles         this month's figures
├── AccountStrip       accounts and what they hold, then Edit accounts
├── ThisMonth          likely end of the month, money left to spend
├── NextMonth          likely total, range, income, recommended budget
├── CategoryForecast   the five biggest categories of the forecast
├── PlannedCosts       one-time costs coming up
├── TrackRecord        how close earlier predictions were
└── RecentEntries

/forecast              every category of the forecast (See more on Home)
/charts                spending over months and by category
```

---

## 2. State & Workflows

- Everything on Home comes from one request, `budget-workspace`. Only the newest entries are asked for separately.
- **This month** is `outlook`, **next month** is `prediction`. The browser shows these numbers and never works out its own forecast.
- Money left to spend is shown twice: what the budget allows, and what is in the accounts. They can differ a lot.
- The chosen month is the same on Home and `/forecast` ([monthView.ts](../src/lib/monthView.ts)).
- A graph of what the accounts held day by day exists only in the phone app.
- A month clicked in a chart of Insights is picked in the other one and under *Where it went*.
- A forecast needs a month with data. Until then the page says what to do first.
- **Planned costs** can be added, paid or removed here. The card is hidden while there are none; the first one is added as *Upcoming* in the entry form. Paying one saves an entry.

---

## 3. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `getBudgetWorkspace` | `GET /budget/months` |
| `getTransactions` | `GET /transactions` |
| `createPlannedCost`, `deletePlannedCost` | `POST /budget/planned`, `DELETE /budget/planned/:id` |
| `payPlannedCost` | `POST /budget/planned/:id/paid` |

---

## 4. Source Files Reference

* [src/app/page.tsx](../src/app/page.tsx), [src/app/charts/page.tsx](../src/app/charts/page.tsx)
* [src/components/forecast/](../src/components/forecast/ThisMonth.tsx): the cards
* [src/components/AccountStrip.tsx](../src/components/AccountStrip.tsx), [src/components/RecentEntries.tsx](../src/components/RecentEntries.tsx)
* [src/lib/forecast.ts](../src/lib/forecast.ts): helpers for showing the forecast
