# Goals and Accounts (Frontend)

Money put aside, and where all the money is.

API side: [Goals and accounts](https://github.com/rsresta07/masanta-api/blob/main/docs/goals-and-accounts.md).

---

## 1. Pages & Entry Points

| Where | For |
|---|---|
| `/savings` | Goals: progress, where the money is, where it came from, how long it will take |
| `MoveMoneyModal` | Moves money between an account and a goal |
| `/settings?tab=accounts` | Balances, currencies, which accounts are savings |
| Home, `AccountStrip` | All accounts in a row, each with its amount, then a link to edit them |
| `AccountChooser`, on all three | Marks accounts as savings |

---

## 2. State & Workflows

- **Goal money is part of what an account shows**, with how much of it is for goals under it on Goals. Pickers show only the total. It is never counted as money to spend.
- **A savings account** is kept out of what you can spend as a whole. Marking one moves no money.
- **Keep it in** puts goal money in another account than it came from. It is in `EntrySheet` and `MoveMoneyModal`, and starts as the same account. Going back, *Take it out of* starts with an account that holds some of the goal (`goalMoneyFrom` in [whatif.ts](../src/lib/whatif.ts)).
- **Moving money** saves an ordinary entry, so it can be changed or deleted in Transactions.
- **Other currencies** are shown with their value in NPR ([currency.ts](../src/lib/currency.ts)). Rates come from the API, never from the browser.

---

## 3. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `getSavingsPlans`, `upsertSavingsPlan`, `deleteSavingsPlan` | `GET`, `POST`, `DELETE /budget/savings` |
| `moveGoalMoney` | `POST /budget/savings/move` |
| `setAccountSavings` | `PUT /budget/accounts/savings` |
| `updateBudgetMonth` | `PUT /budget/months/:id`, which holds the balances |
| `getRates` | `GET /budget/rates` |
| `getTransactions` | `GET /transactions?goal=`, the entries of one goal |

---

## 4. Current Scope & Limitations

- A goal can't be renamed.
- Choosing which accounts show on Home exists only in the phone app.

---

## 5. Source Files Reference

* [src/app/savings/page.tsx](../src/app/savings/page.tsx)
* [src/components/MoveMoneyModal.tsx](../src/components/MoveMoneyModal.tsx)
* [src/components/AccountStrip.tsx](../src/components/AccountStrip.tsx), [src/components/AccountChooser.tsx](../src/components/AccountChooser.tsx)
* [src/app/settings/page.tsx](../src/app/settings/page.tsx)
* [src/lib/currency.ts](../src/lib/currency.ts)
