"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, X } from "lucide-react";
import { clsx } from "clsx";
import {
  createEntries,
  deleteTransaction,
  errorMessage,
  getBudgetWorkspace,
  updateEntry,
  type EntryInput,
  type EntryKind,
} from "../api";
import { BUCKET_ORDER, bucketLabel } from "../lib/buckets";
import { formatMoney, normaliseCurrency } from "../lib/currency";
import { askConfirm } from "../lib/confirm";
import { formatDay, parseAmount, todayISO } from "../lib/format";
import { categoryOptions } from "../lib/look";
import { markEntryNow } from "../lib/notify";
import { enqueueLine } from "../lib/offlineQueue";
import { ENTRY_SHEET_EVENT, openQuickAdd, type EntrySheetRequest } from "../lib/quickAddEvent";
import { isNetworkError, monthForDate, planQuickLine, savePlan } from "../lib/quickEntry";
import { CategoryIcon } from "./CategoryIcon";
import { GoalHint } from "./GoalHint";
import { Sheet } from "./Sheet";

const KINDS: { value: EntryKind; label: string }[] = [
  { value: "expense", label: "Spending" },
  { value: "income", label: "Income" },
  { value: "transfer", label: "Transfer" },
];
const SHOWN_CATEGORIES = 8;
const LAST_ACCOUNT = "qe-expense-account";
const TEMPLATES = "quick-templates";

const field = "w-full h-11 px-3 rounded-lg bg-background border border-input text-base lg:text-sm";
const chip = (on: boolean) =>
  clsx(
    "inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full text-sm font-medium whitespace-nowrap transition cursor-pointer",
    on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:opacity-80",
  );

const stored = (key: string) => (typeof window === "undefined" ? "" : (localStorage.getItem(key) ?? ""));

/** Everything that shows money; they all follow from entries. */
export function useRefreshMoney() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ["budget-workspace", "transactions", "insights", "allowances", "savings", "networth", "categories", "tags", "workbook-bucket-categories"].map(
        (key) => queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}

/** Listens for "add" and "edit" from anywhere in the app and shows the form for it. */
export function EntrySheet() {
  const [request, setRequest] = useState<(EntrySheetRequest & { id: number }) | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  useEffect(() => {
    const open = (e: Event) => {
      setRequest({ ...((e as CustomEvent<EntrySheetRequest>).detail ?? {}), id: Date.now() });
      setIsOpen(true);
    };
    window.addEventListener(ENTRY_SHEET_EVENT, open);
    return () => window.removeEventListener(ENTRY_SHEET_EVENT, open);
  }, []);

  return (
    <>
      <Sheet open={isOpen} onClose={close} title={request?.entry ? "Edit entry" : "Add an entry"} bare desktop="corner">
        {request && <EntryForm key={request.id} kind={request.kind} date={request.date} entry={request.entry} onClose={close} />}
      </Sheet>
      <button
        type="button"
        onClick={() => (isOpen ? close() : openQuickAdd())}
        aria-label={isOpen ? "Close" : "Add spending, income or a transfer"}
        aria-expanded={isOpen}
        className="hidden lg:flex fixed bottom-6 right-6 z-50 size-14 rounded-2xl bg-primary text-primary-foreground shadow-lg items-center justify-center hover:opacity-90 active:scale-95 transition cursor-pointer"
      >
        <Plus className={clsx("size-6 transition-transform duration-200", isOpen && "rotate-45")} />
      </button>
    </>
  );
}

function EntryForm({ kind: firstKind, date: firstDate, entry, onClose }: EntrySheetRequest & { onClose: () => void }) {
  const refresh = useRefreshMoney();
  const { data } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false });
  const months = useMemo(() => data?.months ?? [], [data]);
  const looks = useMemo(() => data?.looks ?? [], [data]);

  const [kind, setKind] = useState<EntryKind>(entry?.kind ?? firstKind ?? "expense");
  const refund = !!entry && entry.kind === "expense" && entry.amount < 0;
  const [amount, setAmount] = useState(entry ? String(Math.abs(entry.amount)) : "");
  const [category, setCategory] = useState(entry?.category_name ?? "");
  const [bucketPick, setBucketPick] = useState(entry?.bucket ?? "");
  const [name, setName] = useState(entry && entry.description !== entry.category_name ? entry.description : "");
  const [note, setNote] = useState(entry?.note ?? "");
  const [date, setDate] = useState(entry?.date ?? firstDate ?? todayISO());
  const [accountPick, setAccountPick] = useState<string | null>(entry ? entry.account : null);
  const [toPick, setToPick] = useState(entry?.to_account ?? "");
  const [oneLine, setOneLine] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const today = todayISO();
  const month = monthForDate(months, date, today);
  const accounts = month?.accounts ?? [];
  const has = (a: string) => accounts.some((x) => x.account === a);
  const remembered = stored(LAST_ACCOUNT);
  const account = accountPick ?? (has(remembered) ? remembered : kind === "transfer" ? (accounts[0]?.account ?? "") : "");
  const toAccount = toPick || (accounts.find((a) => a.account !== account)?.account ?? "");

  const options = useMemo(
    () => (kind === "transfer" ? [] : categoryOptions(kind, looks, months)),
    [kind, looks, months],
  );
  const typed = category.trim().toLowerCase();
  const chosen = options.find((o) => o.name.toLowerCase() === typed);
  const bucket = bucketPick || chosen?.bucket || "Fundamentals";
  // The field both finds a category and names a new one, so the grid never has to grow.
  const shown = useMemo(() => {
    const first = options.slice(0, SHOWN_CATEGORIES);
    if (chosen) return first.includes(chosen) ? first : [chosen, ...first.slice(0, SHOWN_CATEGORIES - 1)];
    return typed ? options.filter((o) => o.name.toLowerCase().includes(typed)).slice(0, SHOWN_CATEGORIES) : first;
  }, [options, chosen, typed]);

  const run = async (work: () => Promise<unknown>, fallback: string, offline?: () => void) => {
    setBusy(true);
    setError("");
    try {
      await work();
      markEntryNow();
      await refresh();
      onClose();
    } catch (e) {
      if (offline && isNetworkError(e)) {
        offline();
        onClose();
        return;
      }
      setError(errorMessage(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!(value > 0)) return setError("Enter an amount greater than 0.");
    if (kind !== "transfer" && !category.trim()) return setError("Choose a category.");
    if (kind === "transfer" && (!account || !toAccount || account === toAccount)) {
      return setError(accounts.length < 2 ? "Add at least two accounts in Settings first." : "Pick two different accounts.");
    }
    if (!month) return setError("No month covers that date. Add the month under Budget first.");
    const input: EntryInput = {
      kind,
      category: kind === "transfer" ? "" : (chosen?.name ?? category.trim()),
      name: name.trim(),
      amount: refund && kind === "expense" ? -value : value,
      date,
      account,
      to_account: kind === "transfer" ? toAccount : "",
      bucket: kind === "expense" ? bucket : "",
      note: note.trim(),
    };
    if (entry) return void run(() => updateEntry(entry.id, input), "Could not save your change.");
    localStorage.setItem(LAST_ACCOUNT, account);
    void run(
      () => createEntries([input]),
      "Could not save.",
      () => enqueueLine(`${input.name || input.category || "Transfer"} ${input.amount}`, input.date, [input]),
    );
  };

  const remove = async () => {
    if (!entry) return;
    const detail = entry.linked ? "The month, account and goals are corrected too." : undefined;
    if (!(await askConfirm(`Delete "${entry.description}"?`, { detail }))) return;
    void run(() => deleteTransaction(entry.id), "Could not delete.");
  };

  const accountSelect = (label: string, value: string, pick: (a: string) => void, optional: boolean) => (
    <label className="block space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <select value={value} onChange={(e) => pick(e.target.value)} className={field}>
        {optional && <option value="">No account</option>}
        {accounts.map((a) => (
          <option key={a.account} value={a.account}>
            {a.account} ({formatMoney(a.amount, a.currency)})
          </option>
        ))}
      </select>
    </label>
  );
  const sendCurrency = kind === "transfer" ? normaliseCurrency(accounts.find((a) => a.account === account)?.currency) : "NPR";
  const pickKind = (k: EntryKind) => {
    setOneLine(false);
    setError("");
    if (k === kind) return;
    setKind(k);
    setCategory("");
    setBucketPick("");
  };
  const alert = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );
  const tab = (on: boolean) =>
    clsx(
      "flex-1 h-10 px-2 lg:px-4 rounded-full text-sm font-medium whitespace-nowrap transition cursor-pointer",
      on ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div className="px-4 pb-4 lg:p-5 space-y-3 lg:space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-lg font-bold">{entry ? (refund ? "Edit money back" : "Edit entry") : "Add"}</h2>
        {!refund && (
          <div role="group" aria-label="What kind of entry" className="order-last w-full lg:order-none lg:w-auto lg:flex-1 flex gap-1 p-1 rounded-full bg-muted">
            {KINDS.map((k) => (
              <button key={k.value} type="button" aria-pressed={!oneLine && kind === k.value} onClick={() => pickKind(k.value)} className={tab(!oneLine && kind === k.value)}>
                {k.label}
              </button>
            ))}
            {!entry && (
              <button
                type="button"
                aria-pressed={oneLine}
                onClick={() => {
                  setOneLine(true);
                  setError("");
                }}
                className={tab(oneLine)}
              >
                One line
              </button>
            )}
          </div>
        )}
        <div className="ml-auto flex items-center -mr-2">
          {entry && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              aria-label="Delete this entry"
              className="flex items-center justify-center size-11 rounded-full text-destructive hover:bg-destructive/10 transition cursor-pointer"
            >
              <Trash2 className="size-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex items-center justify-center size-11 rounded-full text-muted-foreground hover:bg-accent transition cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>
      </div>

      {oneLine ? (
        <>
          <QuickLine date={date} busy={busy} run={run} setError={setError} />
          {alert}
        </>
      ) : (
        <form onSubmit={submit} className="grid gap-3 lg:grid-cols-2 lg:gap-6">
          <div className="space-y-3">
            <label className="flex items-baseline justify-center gap-2 rounded-2xl bg-muted px-4 py-2 lg:py-3">
              <span className="text-lg font-medium text-muted-foreground">{sendCurrency}</span>
              <input
                autoFocus
                type="text"
                inputMode="decimal"
                aria-label="Amount"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono w-44 bg-transparent text-4xl font-bold outline-none placeholder:text-muted-foreground/50"
              />
            </label>
            {kind === "transfer" ? (
              <>
                {accountSelect("From", account, setAccountPick, false)}
                {accountSelect("To", toAccount, setToPick, false)}
              </>
            ) : (
              <>
                <input
                  type="text"
                  aria-label="Find a category or name a new one"
                  placeholder="Find or add a category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setBucketPick("");
                  }}
                  className={field}
                />
                <div role="group" aria-label="Category" className="grid grid-cols-4 gap-1">
                  {shown.map((o) => {
                    const on = o === chosen;
                    return (
                      <button
                        key={o.name}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          setCategory(on ? "" : o.name);
                          setBucketPick("");
                        }}
                        className={clsx(
                          "flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 lg:py-2 text-xs transition cursor-pointer",
                          on ? "bg-primary/15 font-bold ring-2 ring-inset ring-primary" : "hover:bg-accent",
                        )}
                      >
                        <CategoryIcon name={o.name} />
                        <span className="w-full truncate text-center">{o.name}</span>
                      </button>
                    );
                  })}
                  {typed !== "" && shown.length === 0 && (
                    <p className="col-span-4 flex items-center gap-3 rounded-xl bg-primary/10 px-3 py-2.5 text-sm">
                      <CategoryIcon name={category} size="sm" />
                      <span>
                        New category: <span className="font-bold">{category.trim()}</span>
                      </span>
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {kind === "expense" && (
              <div role="group" aria-label="This counts as" className="space-y-1">
                <p className="text-xs text-muted-foreground">This counts as</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {BUCKET_ORDER.map((b) => (
                    <button key={b} type="button" aria-pressed={bucket === b} onClick={() => setBucketPick(b)} className={clsx(chip(bucket === b), "justify-center")}>
                      {bucketLabel(b)}
                    </button>
                  ))}
                </div>
                <GoalHint bucket={bucket} category={category} />
              </div>
            )}
            {kind !== "transfer" &&
              accounts.length > 0 &&
              accountSelect(kind === "income" ? "Paid into" : "Paid from", account, setAccountPick, true)}
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 min-w-0">
                <span className="text-xs text-muted-foreground">Title (optional)</span>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "transfer" ? "Transfer" : category || "Lunch"} className={field} />
              </label>
              <label className="space-y-1 min-w-0">
                <span className="text-xs text-muted-foreground">Note (optional)</span>
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className={field} />
              </label>
            </div>
            <label className="flex items-center justify-between gap-3">
              <span className="text-sm">{formatDay(date)}</span>
              <input type="date" aria-label="Date" required value={date} onChange={(e) => setDate(e.target.value)} className={clsx(field, "max-w-44")} />
            </label>
            {entry && !entry.linked && (
              <p className="text-xs text-muted-foreground">
                This came from a list and is not part of the month&apos;s totals, so changing it does not change them.
              </p>
            )}
            {alert}
            <button
              type="submit"
              disabled={busy || !data}
              className="mt-auto w-full h-12 shrink-0 rounded-full bg-primary text-primary-foreground text-base font-bold hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              {busy ? "Saving..." : entry ? "Save changes" : kind === "income" ? "Add income" : kind === "transfer" ? "Move money" : "Add spending"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/** For fast typers: a whole entry in one line, with lines you can keep for one tap. */
function QuickLine({
  date,
  busy,
  run,
  setError,
}: {
  date: string;
  busy: boolean;
  run: (work: () => Promise<unknown>, fallback: string, offline?: () => void) => Promise<void>;
  setError: (message: string) => void;
}) {
  const { data } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false });
  const [line, setLine] = useState("");
  const [keep, setKeep] = useState(false);
  const [templates, setTemplates] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(stored(TEMPLATES) || "[]");
      return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  });
  const store = (next: string[]) => {
    setTemplates(next);
    localStorage.setItem(TEMPLATES, JSON.stringify(next));
  };

  const add = (text: string) => {
    const result = planQuickLine({ line: text, date, today: todayISO(), months: data?.months ?? [], looks: data?.looks });
    if (!result.ok) return setError(result.message);
    const trimmed = text.trim();
    if (keep && !templates.includes(trimmed)) store([...templates, trimmed].slice(-8));
    void run(() => savePlan(result.plan), "Could not save.", () => enqueueLine(text, date));
  };

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(line);
        }}
        className="space-y-2"
      >
        <div className="flex gap-2">
          <input
            autoFocus
            type="text"
            aria-label="Entry in one line"
            value={line}
            onChange={(e) => setLine(e.target.value)}
            placeholder="coffee 150 #fun esewa"
            className={field}
          />
          <button type="submit" disabled={busy || !line.trim()} className="h-11 px-5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium cursor-pointer disabled:opacity-50">
            Add
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          #fund for needs, #fun for wants, #future for savings, then an account name. Start with + for income. Split a
          receipt: mart 3000 = food 2000 + household.
        </p>
        <label className="flex items-center gap-2 min-h-9 text-xs text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-4 accent-primary" />
          Keep this line for one-tap use
        </label>
      </form>
      {templates.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {templates.map((t) => (
            <span key={t} className="inline-flex items-center h-10 rounded-full bg-secondary text-secondary-foreground text-sm">
              <button type="button" disabled={busy} onClick={() => add(t)} className="h-10 pl-4 pr-2 cursor-pointer disabled:opacity-50">
                {t}
              </button>
              <button
                type="button"
                aria-label={`Remove ${t}`}
                onClick={() => store(templates.filter((x) => x !== t))}
                className="h-10 pl-1 pr-3 text-muted-foreground hover:text-destructive cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
