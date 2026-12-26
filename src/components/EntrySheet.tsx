"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, X } from "lucide-react";
import { clsx } from "clsx";
import {
  createEntries,
  deleteTransaction,
  errorMessage,
  fetchAllPages,
  getBudgetWorkspace,
  getSavingsPlans,
  updateEntry,
  type EntryInput,
  type EntryKind,
} from "../api";
import { BUCKET_ORDER, bucketLabel } from "../lib/buckets";
import { formatMoney, normaliseCurrency } from "../lib/currency";
import { askConfirm } from "../lib/confirm";
import { formatNPR, parseAmount, todayISO } from "../lib/format";
import { categoryOptions } from "../lib/look";
import { SAVINGS_BUCKET } from "../lib/money";
import { enqueueLine } from "../lib/offlineQueue";
import { ENTRY_SHEET_EVENT, openQuickAdd, type EntrySheetRequest, type EntryType } from "../lib/quickAddEvent";
import { isNetworkError, monthForDate, planQuickLine, savePlan } from "../lib/quickEntry";
import { CategoryIcon } from "./CategoryIcon";
import { DateField } from "./DateField";
import { Sheet } from "./Sheet";
import { Tabs } from "./Tabs";

const TYPES: { key: EntryType; label: string }[] = [
  { key: "expense", label: "Spending" },
  { key: "income", label: "Income" },
  { key: "saving", label: "To a goal" },
  { key: "lent", label: "Lent" },
  { key: "borrowed", label: "Borrowed" },
  { key: "transfer", label: "Transfer" },
];
const SAVE: Record<EntryType, string> = {
  expense: "Add spending",
  income: "Add income",
  saving: "Put into savings",
  lent: "Add money lent",
  borrowed: "Add money borrowed",
  transfer: "Move money",
};
/** What an entry below 0 is. */
const BACK: Partial<Record<EntryType, string>> = {
  expense: "Edit money back",
  saving: "Edit money taken out",
  lent: "Edit money you got back",
  borrowed: "Edit money you paid back",
};
const SPEND_BUCKETS = BUCKET_ORDER.filter((b) => b !== SAVINGS_BUCKET);
const SHOWN_CATEGORIES = 8;
/** The menu choice for savings that belong to no goal; a goal cannot be named this. */
const OTHER = "\u0000other";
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
      ["budget-workspace", "transactions", "insights", "allowances", "savings", "networth", "loans", "categories", "tags", "workbook-bucket-categories"].map(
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
        aria-label={isOpen ? "Close" : "Add an entry"}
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

  const { data: goals = [] } = useQuery({ queryKey: ["savings", "all"], queryFn: () => fetchAllPages(getSavingsPlans), retry: false });

  const [type, setType] = useState<EntryType>(entry ? (entry.bucket === SAVINGS_BUCKET ? "saving" : entry.kind) : (firstKind ?? "expense"));
  const kind: EntryKind = type === "saving" ? "expense" : type;
  const loan = type === "lent" || type === "borrowed";
  const back = !!entry && entry.amount < 0;
  const [goal, setGoal] = useState(entry?.goal ?? "");
  const [otherSaving, setOtherSaving] = useState(false);
  const [amount, setAmount] = useState(entry ? String(Math.abs(entry.amount)) : "");
  const [category, setCategory] = useState(entry?.category_name ?? "");
  const [bucketPick, setBucketPick] = useState(entry && entry.bucket !== SAVINGS_BUCKET ? entry.bucket : "");
  const [name, setName] = useState(entry && entry.description !== entry.category_name ? entry.description : "");
  const [note, setNote] = useState(entry?.note ?? "");
  const [date, setDate] = useState(entry?.date ?? firstDate ?? todayISO());
  const [accountPick, setAccountPick] = useState<string | null>(entry ? entry.account : null);
  const [toPick, setToPick] = useState(entry?.to_account ?? "");
  // Goal money can be kept in another account than it came from; "" is the same one.
  const [keepPick, setKeepPick] = useState(entry?.bucket === SAVINGS_BUCKET ? entry.to_account : "");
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
    () =>
      kind === "expense" || kind === "income"
        ? categoryOptions(kind, looks, months).filter((o) => kind === "income" || (o.bucket === SAVINGS_BUCKET) === (type === "saving"))
        : [],
    [kind, type, looks, months],
  );
  const typed = category.trim().toLowerCase();
  const chosen = options.find((o) => o.name.toLowerCase() === typed);
  const bucket = bucketPick || chosen?.bucket || "Fundamentals";
  const goalOf = (name: string) => goals.find((g) => g.name.toLowerCase() === name.trim().toLowerCase());
  // A savings line needs no goal; then it is named like any category.
  const namedSaving = type === "saving" && (otherSaving || goals.length === 0 || (category !== "" && !goalOf(category)));
  // Also when the goal is gone or not loaded yet, so that a change of the note loses nothing.
  const canKeep = type === "saving" && accounts.length > 0 && (!!goalOf(category) || (!!entry?.to_account && category === entry.category_name));
  const keep = canKeep && keepPick !== account ? keepPick : "";
  const receives = kind === "income" || kind === "borrowed";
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
    if (loan && !name.trim()) return setError(type === "lent" ? "Enter who you lent it to." : "Enter who you borrowed it from.");
    if (!loan && kind !== "transfer" && !category.trim()) return setError(type === "saving" ? "Choose a goal." : "Choose a category.");
    if (kind === "transfer" && (!account || !toAccount || account === toAccount)) {
      return setError(accounts.length < 2 ? "Add at least two accounts in Settings first." : "Pick two different accounts.");
    }
    if (!month) return setError("No month covers that date. Add the month under Budget first.");
    const input: EntryInput = {
      kind,
      category: loan || kind === "transfer" ? "" : ((type === "saving" ? goalOf(category)?.name : undefined) ?? chosen?.name ?? category.trim()),
      name: name.trim(),
      amount: back ? -value : value,
      date,
      account,
      to_account: kind === "transfer" ? toAccount : keep,
      bucket: type === "saving" ? SAVINGS_BUCKET : kind === "expense" ? bucket : "",
      note: note.trim(),
      goal: type === "saving" || kind === "transfer" ? "" : goal,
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
  const pickTab = (t: EntryType | "line") => {
    setOneLine(t === "line");
    setError("");
    if (t === "line" || t === type) return;
    setType(t);
    setCategory("");
    setBucketPick("");
    setGoal("");
    setOtherSaving(false);
  };
  const alert = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );

  return (
    <div className="px-4 pb-4 lg:p-5 space-y-3 lg:space-y-4">
      <div className="flex items-center gap-4">
        <h2 className="text-lg font-bold">{entry ? ((back && BACK[type]) || "Edit entry") : "Add"}</h2>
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

      {!back && (
        <Tabs
          label="What kind of entry"
          tabs={entry ? TYPES : [...TYPES, { key: "line" as const, label: "One line" }]}
          value={oneLine ? "line" : type}
          onChange={pickTab}
        />
      )}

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
            ) : loan ? (
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{type === "lent" ? "Lent to" : "Borrowed from"}</span>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" autoComplete="off" className={field} />
                <span className="block text-xs text-muted-foreground">
                  {type === "lent"
                    ? "Not counted as spending. It stays on your list until it is given back."
                    : "Not counted as income. It stays on your list until you pay it back."}
                </span>
              </label>
            ) : (
              <>
                {type === "saving" && goals.length > 0 && (
                  <label className="block space-y-1">
                    <span className="text-xs text-muted-foreground">Goal</span>
                    <select
                      value={namedSaving ? OTHER : (goalOf(category)?.name ?? "")}
                      onChange={(e) => {
                        setOtherSaving(e.target.value === OTHER);
                        setCategory(e.target.value === OTHER ? "" : e.target.value);
                      }}
                      className={field}
                    >
                      <option value="" disabled>
                        Choose a goal
                      </option>
                      {goals.map((g) => (
                        <option key={g.name} value={g.name}>
                          {g.name} ({formatNPR(g.collected_total)}
                          {g.target_amount > 0 && ` of ${formatNPR(g.target_amount)}`})
                        </option>
                      ))}
                      <option value={OTHER}>Other savings, no goal</option>
                    </select>
                  </label>
                )}
                {type === "saving" && <p className="text-xs text-muted-foreground">Counted as saved, not spent.</p>}
                {(type !== "saving" || namedSaving) && (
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
              </>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {type === "expense" && (
              <div role="group" aria-label="This counts as" className="space-y-1">
                <p className="text-xs text-muted-foreground">This counts as</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {SPEND_BUCKETS.map((b) => (
                    <button key={b} type="button" aria-pressed={bucket === b} onClick={() => setBucketPick(b)} className={clsx(chip(bucket === b), "justify-center")}>
                      {bucketLabel(b)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {kind !== "transfer" &&
              accounts.length > 0 &&
              accountSelect(receives !== back ? "Paid into" : "Paid from", account, setAccountPick, true)}
            {canKeep && (
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{back ? "Taken out of" : "Keep it in"}</span>
                <select value={keep} onChange={(e) => setKeepPick(e.target.value)} className={field}>
                  <option value="">{account ? `Same account (${account})` : "Not written down"}</option>
                  {keep && !has(keep) && <option value={keep}>{keep}</option>}
                  {accounts
                    .filter((a) => a.account !== account)
                    .map((a) => (
                      <option key={a.account} value={a.account}>
                        {a.account} ({formatMoney(a.amount, a.currency)})
                      </option>
                    ))}
                </select>
              </label>
            )}
            {goals.length > 0 && type !== "saving" && kind !== "transfer" && (
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{receives ? "Put it into a goal" : "Use money from a goal"}</span>
                <select value={goal} onChange={(e) => setGoal(e.target.value)} className={field}>
                  <option value="">No goal</option>
                  {goals
                    .filter((g) => receives || g.collected_total > 0 || g.name === goal)
                    .map((g) => (
                      <option key={g.name} value={g.name}>
                        {g.name} ({formatNPR(g.collected_total)})
                      </option>
                    ))}
                </select>
              </label>
            )}
            <div className={clsx("grid gap-3", !loan && "grid-cols-2")}>
              {!loan && (
                <label className="space-y-1 min-w-0">
                  <span className="text-xs text-muted-foreground">Title (optional)</span>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "transfer" ? "Transfer" : category || (type === "saving" ? "" : "Lunch")} className={field} />
                </label>
              )}
              <label className="space-y-1 min-w-0">
                <span className="text-xs text-muted-foreground">Note (optional)</span>
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className={field} />
              </label>
            </div>
            <DateField label="Date" value={date} onChange={setDate} />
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
              {busy ? "Saving..." : entry ? "Save changes" : SAVE[type]}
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
