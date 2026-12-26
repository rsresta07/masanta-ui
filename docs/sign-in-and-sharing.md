# Sign-in and Shared Budgets (Frontend)

Google's button, the session, and working in someone else's budget.

API side: [Sign-in and shared budgets](https://github.com/rsresta07/masanta-api/blob/main/docs/sign-in-and-sharing.md).

---

## 1. Signing in

1. `AppShell` asks `GET /me`. Without a session it shows `Login` instead of the page, at the same address.
2. `Login` asks the API for the Google client ID and draws Google's button. There is no client ID in this repository.
3. Google hands the page a token. The API checks it and sets the session cookie.
4. Free hosting puts the API to sleep, so the page says when the first request takes long.

| Situation | What happens |
|---|---|
| No connection | Someone signed in here before still sees the app |
| No client ID on the server | The page says what to set |

**Signing out** first makes this device stop receiving notifications, waiting 4 seconds at most, and then ends the session.

---

## 2. Shared budgets

- **Settings, Data** (`Household`): add someone by email, remove them, or leave. They must have signed in to Masanta once.
- **WorkspaceSwitcher** appears when someone has shared a budget with you. The choice is kept as `workspace-id`, and every request then carries `X-Workspace`.
- **Activity** shows what each person spent and saved this month.
- Imports, backups and notifications stay your own.

---

## 3. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `getMe`, `logoutUser` | `GET /me`, `POST /logout` |
| `getGoogleClientId`, `loginWithGoogle` | `GET /auth/config`, `POST /auth/google` |
| `getHousehold`, `getHouseholdActivity` | `GET /household`, `GET /household/activity` |
| `addHouseholdMember`, `removeHouseholdMember` | `POST /household/members`, `DELETE /household/members/:id` |

---

## 4. Source Files Reference

* [src/components/Login.tsx](../src/components/Login.tsx), [src/components/AppShell.tsx](../src/components/AppShell.tsx)
* [src/components/settings/Household.tsx](../src/components/settings/Household.tsx), [src/components/WorkspaceSwitcher.tsx](../src/components/WorkspaceSwitcher.tsx)
* [src/components/settings/AppearanceAccount.tsx](../src/components/settings/AppearanceAccount.tsx): sign out
* [src/api.ts](../src/api.ts): the `X-Workspace` header
