# Import and Backup (Frontend)

Bringing data in from elsewhere, and keeping a copy of it.

API side: [Imports](https://github.com/rsresta07/masanta-api/blob/main/docs/imports.md), [Backup and export](https://github.com/rsresta07/masanta-api/blob/main/docs/backup-and-export.md).

---

## 1. Pages & Entry Points

| Where | For |
|---|---|
| `/import` | Cashew export, bank statement (CSV), Excel workbook |
| `/settings?tab=data` | Full backup, CSV export, restore, automatic backups |

---

## 2. Workflows

**Cashew** (`CashewImport`)

1. Choose the file. The preview shows months, accounts, goals and what each category would count as. Nothing is saved yet.
2. Decide what to bring in, the type of each category, which accounts are savings, and whether months that exist are kept or replaced.
3. Import. Doing it again with a newer export is safe.

**Bank statement or workbook** (`UploadModal`): a `.csv` shows its guessed columns to check first. An `.xlsx` is imported at once. Rows from a statement are only listed and change no totals; the page says so.

**Restore:** *merge* adds what is missing, *replace* clears everything first and asks before it does. After *replace* the budget runs by the months of the file, Nepali or English; *merge* needs a file with the same kind of months.

An import always fills your own budget, also while a shared one is open.

---

## 3. API Endpoints Used

| Function in `src/api.ts` | Request |
|---|---|
| `previewCashew`, `importCashew` | `POST /import/cashew/preview`, `POST /import/cashew` |
| `previewStatement`, `uploadStatement` | `POST /transactions/preview`, `POST /transactions/bulk` |
| `importWorkbookToDB` | `POST /budget/import-xlsx` |
| `downloadExport` | `GET /export?format=json` or `csv` |
| `restoreBackup` | `POST /import/backup` |
| `getBackupSettings`, `setBackupEnabled` | `GET`, `PUT /settings/backup` |
| `runBackupNow`, `downloadBackupFile` | `POST /settings/backup/run`, `GET /settings/backup/files/:name` |

---

## 4. Current Scope & Limitations

- The Excel workbook has Nepali months, so a budget with English ones refuses it.
- The website can't read files from your phone by itself. Automatic Cashew updates are in the [phone app](https://github.com/rsresta07/masanta-app/blob/main/docs/cashew-updates.md).
- Imports, exports and server backups together are limited to 10 a minute.

---

## 5. Source Files Reference

* [src/app/import/page.tsx](../src/app/import/page.tsx)
* [src/components/CashewImport.tsx](../src/components/CashewImport.tsx), [src/components/UploadModal.tsx](../src/components/UploadModal.tsx)
* [src/components/settings/AutoBackup.tsx](../src/components/settings/AutoBackup.tsx), [src/app/settings/page.tsx](../src/app/settings/page.tsx)
