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
| `/loans` | Open loans. Paying one back saves an entry with a negative amount (`SettleLoan`) |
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

The form has *Spending*, *Income* and *Transfer* on top, and under the first two the type. Then it asks for the amount, title, category, account, goal, date and time, then the rest. Date and time start as now.

| Type | Saves |
|---|---|
| Default, Lent, Borrowed | An entry |
| Upcoming | A planned cost for a month (`createPlannedCost`) |
| Subscription, Repeats | A rule (`createRecurringItem`), the same as under *Bills & income* in Settings. It adds to the month and changes no account. *Custom* repeats every so many days, weeks, months or years from the first date. The phone app saves an entry each time instead |

Money goes into a goal under *Transfer*. Upcoming costs and rules need the internet; entries can wait offline.


- **Title:** while typing, titles used before and category names are suggested. One that is known, picked or typed in full, also picks the category it was filed under last. A category the person picked stays.
- **Choices** are rows to scroll sideways ([ChipRow.tsx](../src/components/ChipRow.tsx)). Accounts show all they hold.
- **Account:** every entry has one; it starts with the one used last, or else the first you pay from. An older or imported entry without one keeps none until one is picked.
- **Category:** picked in the row, or in a sheet with all of them. The search there forgives a small typo, as the titles do, and `petrol` finds Transportation. *New* makes one with its icon, color and type ([CategoryEditor.tsx](../src/components/CategoryEditor.tsx)); it is chosen right away.
- **A loan** says how much is still open and has *Got it back* or *I paid it back*. The list says *settled* or *not back yet*; the amount is blue while the loan is open and grey after. When one person has several loans, the oldest is settled first.

`EntryType` in [quickAddEvent.ts](../src/lib/quickAddEvent.ts) adds `saving` to the API's kinds, only for the screen.

---

## 3. One line instead of a form

| Typed | Saves |
|---|---|
| `coffee 150` | Spending |
| `coffee 150 #fun esewa` | The same, with a type or tag and an account |
| `+salary 30000 cash` | Income |
| `mart 3000 = food 2000 + household 700` | One receipt as several entries |
| `Bhatbhateni laxmi sunrise 2000` | Bhatbhateni, under Groceries, paid from the account `LSL` |

Words that name an account are found by [smart.ts](../src/lib/smart.ts): the account's own name, the start of it, or its bank under any of its names, so `laxmi sunrise` finds `LSL`. If two accounts fit, neither is taken.

The words that are left are the title. Its category is the first of these that fits:

1. A category with that name.
2. A title used before.
3. A category among the words: `Bhatbhateni groceries`.
4. One of the first two with a small typo, or a title that starts the same.
5. A category about the same thing (`sameSort` in [look.ts](../src/lib/look.ts)): `petrol` goes to Transportation.

What was understood shows under the line, and the category and account can be changed there. If nothing fits, it asks; the answer is known the next time, because the title was used. A line kept as a button is saved at once, unless it has to ask. A line that names no account gets the usual one, which a kept line shows first.

[quickadd.ts](../src/lib/quickadd.ts) reads the line. [quickEntry.ts](../src/lib/quickEntry.ts) then finds the month and the category, and plans the entries. Up to 8 lines can be kept as templates in this browser. The entries of one line are saved together or not at all; a tag is a separate request after them.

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
| `getTitles` | `GET /transactions/titles` |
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
* [src/components/ChipRow.tsx](../src/components/ChipRow.tsx), [src/components/CategoryPicker.tsx](../src/components/CategoryPicker.tsx), [src/components/TitleField.tsx](../src/components/TitleField.tsx), [src/components/SettleLoan.tsx](../src/components/SettleLoan.tsx)
* [src/lib/titles.ts](../src/lib/titles.ts): what to suggest. [src/lib/loans.ts](../src/lib/loans.ts): how a loan stands
* [src/components/DateField.tsx](../src/components/DateField.tsx): calendar of the budget's months, Nepali or English
* [src/components/TransactionList.tsx](../src/components/TransactionList.tsx)
* [src/lib/quickadd.ts](../src/lib/quickadd.ts), [src/lib/quickEntry.ts](../src/lib/quickEntry.ts), [src/lib/smart.ts](../src/lib/smart.ts), [src/lib/quickAddEvent.ts](../src/lib/quickAddEvent.ts)
* [src/app/transactions/page.tsx](../src/app/transactions/page.tsx), [src/app/loans/page.tsx](../src/app/loans/page.tsx), [src/app/categories/page.tsx](../src/app/categories/page.tsx)
