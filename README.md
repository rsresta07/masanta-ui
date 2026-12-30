# masanta-ui

**Masanta** is a budget app for Nepali or English months. It shows what this month will likely cost, what next month will, and how much you can still spend. *Masanta* (मसान्त) means the end of the month.

This is the website: a Next.js app that also installs on a phone or computer. It needs [masanta-api](https://github.com/rsresta07/masanta-api). There is a separate [Android app](https://github.com/rsresta07/masanta-app) that works without either.

## What it does

- Predicts this month and next month from your own past, with Dashain and Tihar taken into account
- Splits money into needs, wants and savings
- Tracks spending, income, transfers, loans, savings goals and accounts in several currencies
- Plans ahead: bills, limits, one-time costs, debts, cash flow, net worth
- Imports from Cashew, Excel and bank statements; exports everything
- Takes new entries offline and sends them later
- Lets you share a budget with other people

## Quick start

You need Node.js 20.9 or newer, and [masanta-api](https://github.com/rsresta07/masanta-api#quick-start) running with a Google client ID.

```sh
npm install
cp .env.example .env.local   # only if the API is not on http://localhost:8080
npm run dev                  # http://localhost:3000
```

Open `localhost`, not `127.0.0.1`: Google sign-in treats them as different sites.

## Environment variables

| Name | Default | Purpose |
|---|---|---|
| `API_ORIGIN` | `http://localhost:8080` | Where the API runs. Read when the site is **built**, so build again after changing it |
| `NEXT_PUBLIC_API_URL` | `/api` | Only to let the browser call an API directly. That site must then be in the API's `ALLOWED_ORIGINS` |

The browser only talks to this site. `/api/*` is passed on to the API, which keeps the sign-in cookie on one address.

## Pages

| Page | Route | Documentation |
|---|---|---|
| Home | `/` | [Home and forecast](./docs/home-and-forecast.md) |
| Transactions | `/transactions` | [Entries](./docs/entries.md) |
| Budget | `/workbook` | [Budget and months](./docs/budget-and-months.md) |
| Goals | `/savings` | [Goals and accounts](./docs/goals-and-accounts.md) |
| More (phone) | `/more` | [App shell](./docs/app-shell.md) |
| Lent and borrowed | `/loans` | [Entries](./docs/entries.md) |
| Insights | `/charts` | [Home and forecast](./docs/home-and-forecast.md) |
| Past months | `/history` | [Budget and months](./docs/budget-and-months.md) |
| Planner | `/planner` | [Planner](./docs/planner.md) |
| Categories | `/categories` | [Entries](./docs/entries.md) |
| Import data | `/import` | [Import and backup](./docs/import-and-backup.md) |
| Settings | `/settings` | General: [Budget](./docs/budget-and-months.md). Accounts: [Goals and accounts](./docs/goals-and-accounts.md). Bills & income, Limits: [Planner](./docs/planner.md). Data: [Import and backup](./docs/import-and-backup.md), [sharing](./docs/sign-in-and-sharing.md) |

## Structure

```
.
├── src/
│   ├── app/            # One folder per page, layout, colors (globals.css)
│   ├── components/     # Shared parts; forecast/, planner/, settings/ and pwa/ by topic
│   ├── lib/            # Rules and helpers without a screen
│   └── api.ts          # Every request and its types
├── public/
│   ├── sw.js           # Service worker: offline pages and notifications
│   └── icons/          # Logo and app icons
└── docs/               # Developer documentation
```

## Developer Documentation (`docs/`)

| Topic | What it covers |
|---|---|
| [App shell](./docs/app-shell.md) | Layout, navigation, data loading, events, saved settings |
| [Home and forecast](./docs/home-and-forecast.md) | Home, prediction cards, Insights |
| [Entries](./docs/entries.md) | Adding and changing entries, one-line entry, loans, categories |
| [Budget and months](./docs/budget-and-months.md) | Budget, past months, Nepali or English months |
| [Goals and accounts](./docs/goals-and-accounts.md) | Goals, moving money, savings accounts, currencies |
| [Planner](./docs/planner.md) | The six planner tabs, repeating bills, limits |
| [Import and backup](./docs/import-and-backup.md) | Cashew, bank CSV, Excel, backups |
| [Sign-in and shared budgets](./docs/sign-in-and-sharing.md) | Google button, signing out, sharing |
| [Offline and install](./docs/offline-and-install.md) | Service worker, offline queue, installing |
| [Notifications](./docs/notifications.md) | Turning them on, the bell |

How to write these: [DOCS.md](./DOCS.md). Look and feel: [DESIGN.md](./DESIGN.md). Rules for changing the code: [AGENTS.md](./AGENTS.md).

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Finished version |
| `npm run start` | Runs the finished version |
| `npm run lint` | ESLint |

Before pushing: `npm run lint && npm run build`. There are no automated tests in this repository.

## Putting it online

Free on Vercel, with the API on Render and the database on Neon: [the deploy guide](https://github.com/rsresta07/masanta-api/blob/main/docs/deploy.md).
