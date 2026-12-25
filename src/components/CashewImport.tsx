"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useDropzone } from "react-dropzone";
import { CheckCircle2, FileUp } from "lucide-react";
import { clsx } from "clsx";
import {
  errorMessage,
  importCashew,
  previewCashew,
  type CashewPreview,
  type CashewResult,
} from "../api";
import { BUCKET_ORDER, bucketLabel } from "../lib/buckets";
import { lookOf } from "../lib/look";
import { CategoryIcon } from "./CategoryIcon";
import { AccountSwitch } from "./AccountChooser";
import { formatNPR, formatShortDate } from "../lib/format";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Pick a Cashew backup, check how it was understood, then import. Safe to repeat with a newer backup. */
export function CashewImport() {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CashewPreview | null>(null);
  const [buckets, setBuckets] = useState<Record<string, string>>({});
  const [existing, setExisting] = useState<"keep" | "replace">("keep");
  const [parts, setParts] = useState({ transactions: true, goals: true, recurring: true, limits: true });
  const [savingsAccounts, setSavingsAccounts] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CashewResult | null>(null);

  const read = async ([f]: File[]) => {
    if (!f) return;
    setBusy(true);
    setError("");
    try {
      const p = await previewCashew(f);
      setFile(f);
      setPreview(p);
      setSavingsAccounts(p.accounts.filter((a) => a.savings).map((a) => a.name));
      setBuckets(Object.fromEntries(p.categories.map((c) => [c.name, c.bucket])));
    } catch (e) {
      setError(errorMessage(e, "Could not read that file."));
    } finally {
      setBusy(false);
    }
  };
  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop: read, maxFiles: 1, disabled: busy });

  const save = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setResult(await importCashew(file, { existing, buckets, ...parts, savings_accounts: savingsAccounts }));
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(errorMessage(e, "Could not import. Nothing was changed."));
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError("");
  };

  const overlap = useMemo(() => (preview?.months ?? []).filter((m) => m.in_app), [preview]);
  // Guessed categories come first: those are the ones worth a look.
  const categories = useMemo(
    () => [...(preview?.categories ?? [])].sort((a, b) => Number(a.known) - Number(b.known) || b.total - a.total),
    [preview],
  );
  const alert = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );

  if (result) {
    const lines = [
      result.months_added > 0 && `${plural(result.months_added, "month")} added`,
      result.months_replaced > 0 && `${plural(result.months_replaced, "month")} replaced`,
      result.months_kept > 0 && `${plural(result.months_kept, "month")} left as they were`,
      result.transactions > 0 && `${plural(result.transactions, "entry", "entries")} added`,
      result.goals > 0 && `${plural(result.goals, "savings goal")}`,
      result.recurring > 0 && `${plural(result.recurring, "regular bill or income", "regular bills and income")}`,
      result.limits > 0 && `${plural(result.limits, "category limit")}`,
    ].filter(Boolean);
    return (
      <div className="space-y-5">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <CheckCircle2 className="size-5 text-primary" />
          Your Cashew data is in
        </h2>
        <ul className="text-sm text-muted-foreground space-y-1">
          {lines.length ? lines.map((l) => <li key={String(l)}>{l}</li>) : <li>Everything was already up to date.</li>}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/"
            className="inline-flex items-center h-11 px-5 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition"
          >
            See my forecast
          </Link>
          <button
            type="button"
            onClick={reset}
            className="h-11 px-4 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent transition cursor-pointer"
          >
            Import another file
          </button>
        </div>
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="space-y-5">
        <ol className="list-decimal pl-5 space-y-1.5 text-sm text-muted-foreground marker:text-foreground">
          <li>In Cashew, open Settings, then the import and export section.</li>
          <li>Export the data file. Its name ends in .sql or .sqlite.</li>
          <li>Choose that file here. You can check everything before it is saved.</li>
        </ol>
        <div
          {...getRootProps()}
          className={clsx(
            "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-input p-8 text-center transition-colors cursor-pointer hover:bg-accent/40",
            isDragActive && "border-primary bg-primary/5",
            busy && "opacity-60 pointer-events-none",
          )}
        >
          <input {...getInputProps()} aria-label="Cashew backup file" />
          <FileUp className="size-6 text-primary" />
          <p className="text-sm font-medium">{busy ? "Reading your file..." : "Choose your Cashew file"}</p>
        </div>
        {alert}
        <p className="text-xs text-muted-foreground leading-relaxed">
          Cashew has no way for other apps to read your data live, so there is no automatic connection.
          Export and import again whenever you like: months you have not changed here are brought up to date.
        </p>
      </div>
    );
  }

  const notes = [
    preview.transfers > 0 && `${plural(preview.transfers, "transfer or balance fix", "transfers and balance fixes")} come along too, not counted as income or spending.`,
    preview.unpaid > 0 && `${plural(preview.unpaid, "unpaid or upcoming entry", "unpaid or upcoming entries")} are left out until paid.`,
    preview.loans > 0 && `${plural(preview.loans, "loan entry", "loan entries")} go to Lent and borrowed, not counted as income or spending.`,
    (preview.no_rate ?? []).length > 0 && `No exchange rate for ${(preview.no_rate ?? []).join(", ")}, so those amounts are left out.`,
  ].filter(Boolean);
  const partRows = [
    { key: "transactions" as const, label: plural(preview.transactions, "entry", "entries") + " with notes, accounts and icons", show: preview.transactions > 0 },
    { key: "goals" as const, label: plural(preview.goals.length, "savings goal"), show: preview.goals.length > 0 },
    { key: "recurring" as const, label: plural(preview.recurring.length, "regular bill or income", "regular bills and income"), show: preview.recurring.length > 0 },
    { key: "limits" as const, label: plural(preview.limits, "category limit"), show: preview.limits > 0 },
  ].filter((p) => p.show);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-bold">Found {plural(preview.months.length, "month")} of data</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {formatShortDate(preview.first_date)} to {formatShortDate(preview.last_date)}. Nothing is saved yet.
        </p>
      </div>

      {overlap.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold">
            {plural(overlap.length, "month is", "months are")} already in this app
          </legend>
          {(
            [
              ["keep", "Keep what I have here", "Only add months that are missing."],
              ["replace", "Use Cashew's version", "A backup is made first. What you typed here for those months is replaced."],
            ] as const
          ).map(([value, label, hint]) => (
            <label key={value} className="flex items-start gap-3 min-h-11 py-1.5 cursor-pointer">
              <input
                type="radio"
                name="existing"
                checked={existing === value}
                onChange={() => setExisting(value)}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      <section className="space-y-2">
        <h3 className="text-sm font-bold">Check what each category is</h3>
        <p className="text-sm text-muted-foreground">
          Needs are things you must pay, wants are nice to have, savings is money you put away. We guessed; change any
          that look wrong.
        </p>
        <ul className="divide-y divide-border">
          {(showAll ? categories : categories.slice(0, 8)).map((c) => (
            <li key={c.name} className="flex items-center justify-between gap-3 py-2">
              <span className="flex items-center gap-3 min-w-0">
                <CategoryIcon name={c.name} look={{ ...lookOf(c.name, []), ...(c.icon && { icon: c.icon }), ...(c.color && { color: c.color }) }} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium truncate">{c.name}</span>
                  <span className="amt block text-xs text-muted-foreground">{formatNPR(c.total)} in all</span>
                </span>
              </span>
              <select
                aria-label={`What is ${c.name}?`}
                value={buckets[c.name]}
                onChange={(e) => setBuckets((b) => ({ ...b, [c.name]: e.target.value }))}
                className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
              >
                {BUCKET_ORDER.map((b) => (
                  <option key={b} value={b}>
                    {bucketLabel(b)}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
        {categories.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAll((s) => !s)}
            className="h-11 lg:h-9 text-sm font-medium text-primary hover:opacity-80 cursor-pointer"
          >
            {showAll ? "Show fewer" : `Show ${categories.length - 8} more`}
          </button>
        )}
      </section>

      {partRows.length > 0 && (
        <section className="space-y-1">
          <h3 className="text-sm font-bold">Also bring</h3>
          {partRows.map((p) => (
            <label key={p.key} className="flex items-center gap-3 min-h-11 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={parts[p.key]}
                onChange={(e) => setParts((x) => ({ ...x, [p.key]: e.target.checked }))}
                className="size-4 accent-primary"
              />
              {p.label}
            </label>
          ))}
        </section>
      )}

      {preview.accounts.length > 0 && (
        <section className="space-y-1">
          <h3 className="text-sm font-bold">Which accounts do you spend from?</h3>
          <p className="text-xs text-muted-foreground">
            Turn off the ones you save in. You can change this later under Goals.
          </p>
          <div className="divide-y divide-border">
            {preview.accounts.map((a) => (
              <AccountSwitch
                key={a.name}
                account={{ ...a, account: a.name }}
                spend={!savingsAccounts.includes(a.name)}
                onChange={(spend) => setSavingsAccounts((s) => (spend ? s.filter((n) => n !== a.name) : [...s, a.name]))}
              />
            ))}
          </div>
        </section>
      )}

      {preview.goals.some((g) => g.saved > 0) && (
        <section className="space-y-1">
          <h3 className="text-sm font-bold">Kept apart in goals</h3>
          <p className="text-xs text-muted-foreground">
            Not counted as money to spend. You find it under Goals.
          </p>
          <dl className="text-sm divide-y divide-border">
            {preview.goals.filter((g) => g.saved > 0).map((g) => (
              <div key={g.name} className="flex justify-between py-2">
                <dt className="text-muted-foreground">{g.name}</dt>
                <dd className="font-mono">{formatNPR(g.saved)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {notes.length > 0 && (
        <ul className="text-xs text-muted-foreground space-y-1">
          {notes.map((n) => (
            <li key={String(n)}>{n}</li>
          ))}
        </ul>
      )}

      {alert}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="h-11 px-5 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
        >
          {busy ? "Importing..." : "Import"}
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={busy}
          className="h-11 px-4 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent transition cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
