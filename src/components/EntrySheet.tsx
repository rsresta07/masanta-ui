"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2, X } from "lucide-react";
import { clsx } from "clsx";
import {
  createEntries,
  createPlannedCost,
  createRecurringItem,
  deleteTransaction,
  errorMessage,
  fetchAllPages,
  getBudgetWorkspace,
  getLoans,
  getSavingsPlans,
  getTitles,
  updateEntry,
  type EntryInput,
  type EntryKind,
  type AccountBalance,
  type BudgetWorkspaceResponse,
  type RecurringFrequency,
} from "../api";
import { bsIndex, bsYear, dayOfMonth, monthLabel, monthOfDay, toDay, weekday } from "../lib/bs";
import { BUCKET_ORDER, bucketLabel } from "../lib/buckets";
import { accountDetail, normaliseCurrency, usualAccount } from "../lib/currency";
import { askConfirm } from "../lib/confirm";
import { clockOf, formatNPR, parseAmount, todayISO } from "../lib/format";
import { categoryOptions } from "../lib/look";
import { SAVINGS_BUCKET } from "../lib/money";
import { enqueueLine } from "../lib/offlineQueue";
import { ENTRY_SHEET_EVENT, openQuickAdd, type EntrySheetRequest, type EntryType } from "../lib/quickAddEvent";
import { isNetworkError, monthForDate, planQuickLine, savePlan, type QuickLinePlan, type QuickPick } from "../lib/quickEntry";
import { matchTitle, suggestionsFor, type Suggestion, type UsedTitle } from "../lib/titles";
import { useRefreshMoney } from "../lib/useRefreshMoney";
import { CategoryPicker } from "./CategoryPicker";
import { ChipRow } from "./ChipRow";
import { CustomRepeat, draftProblem, FIRST_DRAFT } from "./CustomRepeat";
import { DateField } from "./DateField";
import { SETTLE, SettleLoan } from "./SettleLoan";
import { Sheet } from "./Sheet";
import { Tabs } from "./Tabs";
import { TitleField } from "./TitleField";

/** The bar on top. Every type is on one of the three. */
type Tab = "expense" | "income" | "transfer";
const TABS: { key: Tab; label: string }[] = [
  { key: "expense", label: "Spending" },
  { key: "income", label: "Income" },
  { key: "transfer", label: "Transfer" },
];
const TAB_OF: Record<EntryType, Tab> = { expense: "expense", lent: "expense", income: "income", borrowed: "income", transfer: "transfer", saving: "transfer" };

/** Spending or income that is not simply added once, now. */
type Way = "default" | "upcoming" | "subscription" | "repeats";
const OFTEN: { key: RecurringFrequency; label: string }[] = [
  { key: "weekly", label: "Every week" },
  { key: "monthly", label: "Every month" },
  { key: "quarterly", label: "Every 3 months" },
  { key: "yearly", label: "Every year" },
  { key: "custom", label: "Custom" },
];
const REPEAT_HINT = "It is added to this month now, and to every new month it is due in. No account changes. Stop it in Settings, under Bills & income.";
const HINT: Record<Way, string> = {
  default: "",
  upcoming: "A one-time cost you will pay later, such as a trip or tax. It counts in the forecast, and waits on Home until you pay it.",
  subscription: REPEAT_HINT,
  repeats: REPEAT_HINT,
};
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
/** The choice for savings that belong to no goal; a goal cannot be named this. */
const OTHER = "\u0000other";
const NO_TITLES: UsedTitle[] = [];
const LAST_ACCOUNT = "qe-expense-account";
const TEMPLATES = "quick-templates";

const field = "field-box w-full h-11 px-3 rounded-lg bg-background border border-input text-base lg:text-sm";

const stored = (key: string) => (typeof window === "undefined" ? "" : (localStorage.getItem(key) ?? ""));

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

  const { data: titles = NO_TITLES } = useQuery({ queryKey: ["titles"], queryFn: getTitles, retry: false });
  const { data: loans = [] } = useQuery({ queryKey: ["loans"], queryFn: getLoans, retry: false, enabled: !!entry?.still_open });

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
  const [time, setTime] = useState(entry ? (entry.time ?? "") : clockOf(new Date()));
  const [byTitle, setByTitle] = useState(false); // the category came with the title
  const [settling, setSettling] = useState(false);
  const [oneLine, setOneLine] = useState(false);
  const [way, setWay] = useState<Way>("default");
  const [often, setOften] = useState<RecurringFrequency>("monthly");
  const [custom, setCustom] = useState(FIRST_DRAFT);
  const [duePick, setDuePick] = useState<number | null>(null); // the month of an upcoming cost
  const repeating = way === "subscription" || way === "repeats";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const today = todayISO();
  const month = monthForDate(months, date, today);
  const calendar = data?.calendar ?? "nepali";
  const thisMonth = monthOfDay(toDay(today), calendar);
  const due = duePick ?? thisMonth + 1;
  const accounts = month?.accounts ?? [];
  const has = (a: string) => accounts.some((x) => x.account === a);
  const remembered = stored(LAST_ACCOUNT);
  // An entry from before may have none; it stays so until one is picked. A month without accounts has nothing to pick.
  const account = entry || accounts.length ? (accountPick ?? usualAccount(accounts, remembered)) : "";
  const toAccount = toPick || (accounts.find((a) => a.account !== account)?.account ?? "");

  const options = useMemo(
    () =>
      kind === "expense" || kind === "income"
        ? categoryOptions(kind, looks, months).filter((o) => kind === "income" || (o.bucket === SAVINGS_BUCKET) === (type === "saving"))
        : [],
    [kind, type, looks, months],
  );
  const chosen = options.find((o) => o.name.toLowerCase() === category.trim().toLowerCase());
  const bucket = bucketPick || chosen?.bucket || "Fundamentals";
  const goalOf = (name: string) => goals.find((g) => g.name.toLowerCase() === name.trim().toLowerCase());
  // A savings line needs no goal; then it is named like any category.
  const namedSaving = type === "saving" && (otherSaving || goals.length === 0 || (category !== "" && !goalOf(category)));
  // Also when the goal is gone or not loaded yet, so that a change of the note loses nothing.
  const canKeep = type === "saving" && accounts.length > 0 && (!!goalOf(category) || (!!entry?.to_account && category === entry.category_name));
  const keep = canKeep && keepPick !== account ? keepPick : "";
  const receives = kind === "income" || kind === "borrowed";
  const categories = useMemo(
    () => (type === "saving" ? goals.map((g) => ({ name: g.name, bucket: SAVINGS_BUCKET })) : options),
    [type, goals, options],
  );
  const suggestions = useMemo(() => suggestionsFor(type, titles, categories), [type, titles, categories]);
  /** The person chose it, so a title no longer changes it. */
  const pickCategory = (name: string) => {
    setCategory(name);
    setByTitle(false);
    setBucketPick("");
  };
  const fileUnder = (s: Suggestion) => {
    setCategory(s.category);
    setByTitle(true);
    setOtherSaving(false);
    setBucketPick(s.bucket === SAVINGS_BUCKET ? "" : s.bucket);
  };
  const typeTitle = (t: string) => {
    setName(t);
    if (loan || (category && !byTitle)) return;
    const known = matchTitle(t, suggestions);
    if (known) fileUnder(known);
    else if (byTitle) pickCategory("");
  };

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
    if (repeating) {
      if (!name.trim()) return setError("Enter a name, such as Netflix or Rent.");
      const wrong = often === "custom" && draftProblem(custom);
      if (wrong) return setError(wrong);
      const day = toDay(date);
      return void run(
        () =>
          createRecurringItem({
            kind: kind === "income" ? "income" : "expense",
            name: name.trim(),
            bucket: kind === "income" ? undefined : bucket,
            amount: value,
            frequency: often,
            calendar,
            due_day: often === "weekly" ? weekday(day) : dayOfMonth(day, calendar),
            due_month: often === "quarterly" || often === "yearly" ? bsIndex(monthOfDay(day, calendar)) + 1 : 0,
            ...(often === "custom" ? { every: Number(custom.every), unit: custom.unit, starts_on: date } : {}),
          }),
        "Could not save.",
      );
    }
    if (loan && !name.trim()) return setError(type === "lent" ? "Enter who you lent it to." : "Enter who you borrowed it from.");
    if (!loan && kind !== "transfer" && !category.trim()) return setError(type === "saving" ? "Choose a goal." : "Choose a category.");
    if (way === "upcoming") {
      return void run(
        () =>
          createPlannedCost({
            name: name.trim(),
            category: chosen?.name ?? category.trim(),
            bucket,
            amount: value,
            calendar,
            bs_year: bsYear(due),
            bs_month: bsIndex(due) + 1,
          }),
        "Could not save.",
      );
    }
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
      time,
      account,
      to_account: kind === "transfer" ? toAccount : keep,
      bucket: type === "saving" ? SAVINGS_BUCKET : kind === "expense" ? bucket : "",
      note: note.trim(),
      goal: type === "saving" || kind === "transfer" ? "" : goal,
    };
    if (entry) return void run(() => updateEntry(entry.id, input), "Could not save your change.");
    if (account) localStorage.setItem(LAST_ACCOUNT, account);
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

  const accountRow = (label: string, value: string, pick: (a: string) => void) => (
    <ChipRow
      label={label}
      value={value}
      onChange={pick}
      options={accounts.map((a) => ({ key: a.account, label: a.account, detail: accountDetail(a) }))}
    />
  );
  const sendCurrency = kind === "transfer" ? normaliseCurrency(accounts.find((a) => a.account === account)?.currency) : "NPR";
  const changeType = (t: EntryType) => {
    setError("");
    setType(t);
    setWay("default");
    pickCategory("");
    setGoal("");
    setOtherSaving(false);
  };
  const changeWay = (w: Way | "lent" | "borrowed") => {
    if (w === "lent" || w === "borrowed") return changeType(w);
    if (loan) changeType(TAB_OF[type]);
    setError("");
    setWay(w);
    setOften("monthly");
    setGoal("");
  };
  /** Money put into a goal is a transfer whose other side is the goal. */
  const pickGoal = (g: string) => {
    if (!g) return changeType("transfer");
    if (type === "transfer") {
      setAccountPick(account); // the account on screen stays
      changeType("saving");
    }
    setOtherSaving(g === OTHER);
    pickCategory(g === OTHER ? "" : g);
  };
  const alert = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );

  const open = entry?.still_open ?? 0;
  const loanOf = entry && open > 0 ? loans.find((l) => l.kind === entry.kind && l.person.toLowerCase() === entry.description.toLowerCase()) : undefined;
  if (settling && loanOf) {
    return (
      <div className="px-4 pb-4 lg:p-5 space-y-4">
        <h2 className="text-lg font-bold">{loanOf.kind === "lent" ? `Back from ${loanOf.person}` : `Pay back ${loanOf.person}`}</h2>
        <SettleLoan loan={loanOf} account={entry?.account} onDone={onClose} />
        <button type="button" onClick={() => setSettling(false)} className="w-full h-11 text-sm font-medium text-primary hover:opacity-80 cursor-pointer">
          Back to the entry
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 pb-4 lg:p-5 space-y-3 lg:space-y-4">
      <div className="flex items-center gap-4">
        <h2 className="text-lg font-bold">{entry ? ((back && BACK[type]) || "Edit entry") : "Add"}</h2>
        <div className="ml-auto flex items-center -mr-2">
          {!entry && (
            <button
              type="button"
              onClick={() => {
                setOneLine(!oneLine);
                setError("");
              }}
              className="h-11 px-3 rounded-full text-sm font-medium text-primary hover:bg-accent transition cursor-pointer"
            >
              {oneLine ? "Use the form" : "One line"}
            </button>
          )}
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

      {loanOf && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3">
          <p className="min-w-0 text-sm">
            {loanOf.kind === "lent" ? `${loanOf.person} still owes you ` : `You still owe ${loanOf.person} `}
            <span className="font-mono font-bold whitespace-nowrap text-loan">{formatNPR(open)}</span>
          </p>
          <button
            type="button"
            onClick={() => setSettling(true)}
            className="shrink-0 h-11 lg:h-9 px-4 rounded-full bg-card text-primary text-sm font-bold hover:opacity-80 transition cursor-pointer"
          >
            {SETTLE[loanOf.kind]}
          </button>
        </div>
      )}
      {entry && loan && !back && (entry.still_open === 0 || !entry.linked) && <p className="rounded-2xl bg-muted px-4 py-3 text-sm font-medium text-muted-foreground">Settled</p>}

      {!back && !oneLine && <Tabs fill label="Spending, income or transfer" tabs={TABS} value={TAB_OF[type]} onChange={(t) => t !== TAB_OF[type] && changeType(t)} />}
      {!back && !oneLine && TAB_OF[type] !== "transfer" && (
        <ChipRow
          label="Type"
          value={loan ? type : way}
          onChange={changeWay}
          options={[
            { key: "default", label: "Default" },
            { key: "lent", label: "Lent" },
            { key: "borrowed", label: "Borrowed" },
            ...(entry
              ? []
              : [
                  ...(TAB_OF[type] === "expense"
                    ? [
                        { key: "upcoming" as const, label: "Upcoming" },
                        { key: "subscription" as const, label: "Subscription" },
                      ]
                    : []),
                  { key: "repeats" as const, label: "Repeats" },
                ]),
          ]}
        />
      )}
      {!oneLine && way !== "default" && <p className="text-xs text-muted-foreground">{HINT[way]}</p>}

      {oneLine ? (
        <>
          <QuickLine date={date} time={time} busy={busy} run={run} setError={setError} />
          {alert}
        </>
      ) : (
        <form onSubmit={submit} className="plain-fields grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 space-y-3">
            <label className="field-box block border-input">
              <span className="block text-xs text-muted-foreground">Amount{sendCurrency === "NPR" ? "" : ` (${sendCurrency})`}</span>
              <input
                autoFocus
                type="text"
                inputMode="decimal"
                aria-label="Amount"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono w-full bg-transparent py-1 text-4xl font-bold outline-none placeholder:text-muted-foreground/50"
              />
            </label>
            <TitleField
              label={type === "lent" ? "Lent to" : type === "borrowed" ? "Borrowed from" : repeating ? "Name" : "Title (optional)"}
              placeholder={loan ? "Name" : way === "subscription" ? "Netflix" : repeating ? (kind === "income" ? "Salary" : "Rent") : kind === "transfer" ? "Transfer" : category || (type === "saving" ? "" : "Lunch")}
              value={name}
              onChange={typeTitle}
              suggestions={suggestions}
              onPick={(s) => {
                setName(s.title);
                if (!loan) fileUnder(s);
              }}
            />
            {loan && (
              <p className="text-xs text-muted-foreground">
                {type === "lent"
                  ? "Not counted as spending. It stays on your list until it is given back."
                  : "Not counted as income. It stays on your list until you pay it back."}
              </p>
            )}
            {(type === "expense" || type === "income") && !repeating && <CategoryPicker key={type} options={options} value={category} buckets={type === "income" ? [""] : SPEND_BUCKETS} onChange={pickCategory} />}
            {way !== "default" ? null : type === "transfer" ? (
              <>
                {accountRow("From", account, setAccountPick)}
                {accountRow("To", toAccount, setToPick)}
              </>
            ) : (
              accounts.length > 0 && accountRow(type === "saving" ? (back ? "Put back in" : "From") : receives !== back ? "Paid into" : "Paid from", account, setAccountPick)
            )}
            {(type === "transfer" || type === "saving") && (
              <ChipRow
                label={type === "transfer" ? "Or put it into a goal" : "Goal"}
                value={type === "transfer" ? "" : namedSaving ? OTHER : (goalOf(category)?.name ?? null)}
                onChange={pickGoal}
                options={[
                  ...(back ? [] : [{ key: "", label: "No goal" }]),
                  ...goals.map((g) => ({
                    key: g.name,
                    label: g.name,
                    detail: g.target_amount > 0 ? `${formatNPR(g.collected_total)} of ${formatNPR(g.target_amount)}` : formatNPR(g.collected_total),
                  })),
                  { key: OTHER, label: "Other savings" },
                ]}
              />
            )}
            {type === "saving" && <p className="text-xs text-muted-foreground">Counted as saved, not spent.</p>}
            {type === "saving" && namedSaving && <CategoryPicker key={type} options={options} value={category} buckets={[SAVINGS_BUCKET]} onChange={pickCategory} />}
            {goals.length > 0 && type !== "saving" && type !== "transfer" && way === "default" && (
              <ChipRow
                label={receives ? "Put it into a goal" : "Pay with money from a goal"}
                value={goal}
                onChange={setGoal}
                options={[
                  { key: "", label: "No goal" },
                  ...goals.filter((g) => receives || g.collected_total > 0 || g.name === goal).map((g) => ({ key: g.name, label: g.name, detail: formatNPR(g.collected_total) })),
                ]}
              />
            )}
            {canKeep && (
              <ChipRow
                label={back ? "Taken out of" : "Keep it in"}
                value={keep}
                onChange={setKeepPick}
                options={[
                  { key: "", label: account ? `Same account (${account})` : "Not written down" },
                  ...(keep && !has(keep) ? [{ key: keep, label: keep }] : []),
                  ...accounts.filter((a) => a.account !== account).map((a) => ({ key: a.account, label: a.account, detail: accountDetail(a) })),
                ]}
              />
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            {way === "upcoming" ? (
              <ChipRow
                label="Month you will pay it"
                value={String(due)}
                onChange={(m) => setDuePick(Number(m))}
                options={Array.from({ length: 13 }, (_, k) => ({ key: String(thisMonth + k), label: monthLabel(thisMonth + k, calendar) }))}
              />
            ) : (
              <DateField label={repeating ? "Due on" : "Date"} value={date} onChange={setDate} />
            )}
            {repeating && <ChipRow label="How often" value={often} onChange={setOften} options={way === "subscription" ? OFTEN.filter((o) => o.key !== "weekly") : OFTEN} />}
            {repeating && often === "custom" && <CustomRepeat value={custom} onChange={setCustom} />}
            {way === "default" && (
              <label className="block space-y-1">
                <span className="block text-xs text-muted-foreground">Time</span>
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
              </label>
            )}
            {type === "expense" && (
              <ChipRow label="This counts as" value={bucket} onChange={setBucketPick} options={SPEND_BUCKETS.map((b) => ({ key: b as string, label: bucketLabel(b) }))} />
            )}
            {way === "default" && (
              <label className="block space-y-1">
                <span className="block text-xs text-muted-foreground">Note (optional)</span>
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className={field} />
              </label>
            )}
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
              {busy ? "Saving..." : entry ? "Save changes" : way === "upcoming" ? "Add upcoming cost" : way === "subscription" ? "Add subscription" : SAVE[type]}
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
  time,
  busy,
  run,
  setError,
}: {
  date: string;
  time: string;
  busy: boolean;
  run: (work: () => Promise<unknown>, fallback: string, offline?: () => void) => Promise<void>;
  setError: (message: string) => void;
}) {
  const { data } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false });
  const { data: titles = NO_TITLES } = useQuery({ queryKey: ["titles"], queryFn: getTitles, retry: false });
  const [line, setLine] = useState("");
  const [pick, setPick] = useState<QuickPick>({});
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

  const months = data?.months ?? [];
  const read = (text: string, picked: QuickPick) => planQuickLine({ line: text, date, today: todayISO(), months, looks: data?.looks, titles, pick: picked, lastAccount: stored(LAST_ACCOUNT) });
  const now = read(line, pick);
  const type = (text: string) => {
    setLine(text);
    setError("");
    if (!text.trim()) setPick({}); // another entry starts
  };

  const add = (text: string, picked: QuickPick) => {
    const result = read(text, picked);
    if (!result.ok) return setError(result.message);
    if (result.plan.unsure) {
      setLine(text); // a kept line that needs an answer first
      return setError("Which category is it? Pick one above, or make a new one there.");
    }
    if (result.plan.accountGuessed && text !== line) {
      setLine(text);
      return setError("Is the account right? Change it above if not, then press Add.");
    }
    const trimmed = text.trim();
    if (keep && !templates.includes(trimmed)) store([...templates, trimmed].slice(-8));
    const plan = { ...result.plan, entries: result.plan.entries.map((e) => ({ ...e, time })) };
    void run(() => savePlan(plan), "Could not save.", () => enqueueLine(text, date, plan.entries, plan.tag));
  };

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(line, pick);
        }}
        className="space-y-3"
      >
        <div className="flex gap-2">
          <input
            autoFocus
            type="text"
            aria-label="Entry in one line"
            value={line}
            onChange={(e) => type(e.target.value)}
            placeholder="coffee 150 #fun esewa"
            className={field}
          />
          <button type="submit" disabled={busy || !line.trim()} className="h-11 px-5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium cursor-pointer disabled:opacity-50">
            Add
          </button>
        </div>
        {now.ok ? (
          <Understood
            plan={now.plan}
            accounts={monthForDate(months, date, todayISO())?.accounts ?? []}
            data={data}
            onPick={(p) => {
              setPick({ ...pick, ...p });
              setError("");
            }}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            #fund for needs, #fun for wants, #future for savings, then an account: a bank&apos;s full name also finds its
            short one, such as LSL. Start with + for income. Split a receipt: mart 3000 = food 2000 + household.
          </p>
        )}
        <label className="flex items-center gap-2 min-h-9 text-xs text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-4 accent-primary" />
          Keep this line for one-tap use
        </label>
      </form>
      {templates.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {templates.map((t) => (
            <span key={t} className="inline-flex items-center h-10 rounded-full bg-secondary text-secondary-foreground text-sm">
              <button type="button" disabled={busy} onClick={() => {
                  setPick({});
                  add(t, {});
                }} className="h-10 pl-4 pr-2 cursor-pointer disabled:opacity-50">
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

/** What a typed line will save. The category and account are the same rows as in the form. */
function Understood({ plan, accounts, data, onPick }: { plan: QuickLinePlan; accounts: AccountBalance[]; data?: BudgetWorkspaceResponse; onPick: (p: QuickPick) => void }) {
  const [first] = plan.entries;
  const split = plan.entries.length > 1;
  const saving = first.bucket === SAVINGS_BUCKET;
  const kind = first.kind === "income" ? "income" : "expense";
  const options = useMemo(() => categoryOptions(kind, data?.looks ?? [], data?.months ?? []).filter((o) => o.bucket !== SAVINGS_BUCKET), [kind, data]);
  const total = plan.entries.reduce((s, e) => s + e.amount, 0);
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-muted-foreground">
          {saving ? "Moved to savings" : kind === "income" ? "Income" : "Spending"}
          {plan.tag && `, with the tag #${plan.tag.tag}`}
        </p>
        <p className="text-base font-bold break-words">
          {first.name || first.category}: <span className="font-mono whitespace-nowrap">{formatNPR(total)}</span>
        </p>
        {split &&
          plan.entries.map((e, i) => (
            <p key={i} className="text-xs text-muted-foreground">
              {e.category}: <span className="font-mono">{formatNPR(e.amount)}</span>
            </p>
          ))}
      </div>
      {!split && !saving && (
        <CategoryPicker
          key={kind}
          options={options}
          value={plan.unsure ? "" : first.category}
          buckets={kind === "income" ? [""] : SPEND_BUCKETS}
          onChange={(category, bucket) => onPick({ category, bucket })}
        />
      )}
      {accounts.length > 0 && (
        <ChipRow
          label={kind === "income" ? "Paid into" : "Paid from"}
          value={first.account}
          onChange={(account) => onPick({ account })}
          options={accounts.map((a) => ({ key: a.account, label: a.account, detail: accountDetail(a) }))}
        />
      )}
    </div>
  );
}
