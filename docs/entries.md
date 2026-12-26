# Entries (Frontend)

Adding, changing and finding what happened to the money. One sheet does all of it, from every page.

API side: [Entries and categories](https://github.com/rsresta07/masanta-api/blob/main/docs/entries-and-categories.md).

---

## 1. Pages & Entry Points

| Where | Shows |
|---|---|
| The add button on every page | `EntrySheet`, empty |
| A tap on an entry | `EntrySheet`, filled |
| `/transactions` | All entries, with search and filters |
| `/loans` | Open loans. Paying one back saves an entry with a negative amount |
| `/categories` | Icon, color and type of each category |

---

## 2. The sheet

| Choice | Saved as |
|---|---|
| Spending | `expense` |
| Income | `income` |
| To a goal | `expense` in the bucket `Future You`. Never called spending on screen. *Keep it in*, when it is another account, is saved as `to_account` |
| Lent, Borrowed | `lent`, `borrowed` |
| Transfer | `transfer` |

`EntryType` in [quickAddEvent.ts](../src/lib/quickAddEvent.ts) adds `saving` to the API's kinds, only for the screen.

---

## 3. One line instead of a form

| Typed | Saves |
|---|---|
| `coffee 150` | Spending |
| `coffee 150 #fun esewa` | The same, with a type or tag and an account |
| `+salary 30000 cash` | Income |
| `mart 3000 = food 2000 + household 700` | One receipt as several entries |

[quickadd.ts](../src/lib/quickadd.ts) reads the line. [quickEntry.ts](../src/lib/quickEntry.ts) then finds the month and the category's usual type, and plans the entries. Up to 8 lines can be kept as templates in this browser. The entries of one line are saved together or not at all; a tag is a separate request after them.

---

## 4. After saving

1. `POST /entries` for a new one, `PUT /entries/:id` for a change.
2. Everything the entry can touch is loaded again: months, lists, goals, limits, insights.
3. Without a connection, a new entry waits in the [offline queue](./offline-and-install.md).

---

## 5. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `createEntries`, `updateEntry` | `POST /entries`, `PUT /entries/:id` |
| `getTransactions`, `deleteTransaction` | `GET /transactions`, `DELETE /transactions/:id` |
| `getLoans` | `GET /loans` |
| `getCategories`, `createCategory`, `updateCategory`, `deleteCategory` | `/categories`, `/categories/:id` |
| `addTagEntry` | `POST /budget/tags` |

---

## 6. Current Scope & Limitations

- Changing or deleting an entry needs a connection; only new ones wait offline.
- Entries that repeat on their own day exist only in the phone app. Here, bills repeat by month: [Planner](./planner.md).

---

## 7. Source Files Reference

* [src/components/EntrySheet.tsx](../src/components/EntrySheet.tsx)
* [src/components/DateField.tsx](../src/components/DateField.tsx): calendar of the budget's months, Nepali or English
* [src/components/TransactionList.tsx](../src/components/TransactionList.tsx)
* [src/lib/quickadd.ts](../src/lib/quickadd.ts), [src/lib/quickEntry.ts](../src/lib/quickEntry.ts), [src/lib/quickAddEvent.ts](../src/lib/quickAddEvent.ts)
* [src/app/transactions/page.tsx](../src/app/transactions/page.tsx), [src/app/loans/page.tsx](../src/app/loans/page.tsx), [src/app/categories/page.tsx](../src/app/categories/page.tsx)
