"use client";

import { useState, type FormEvent } from "react";
import { Banknote, ChevronRight, Coins, Landmark, PieChart, Plus, Receipt, Target, Wallet } from "lucide-react";
import { clsx } from "clsx";
import { errorMessage, updateBudgetMonth, type BudgetMonth } from "../api";
import { SPENDING_BUCKETS } from "../lib/alerts";
import { bucketLabel, bucketTargets, suggestBudget } from "../lib/buckets";
import { askConfirm } from "../lib/confirm";
import { currencyOptions, formatMoney } from "../lib/currency";
import { formatNPR, parseAmount } from "../lib/format";
import { monthFigures, SAVINGS_BUCKET, startedWith } from "../lib/money";
import { useRefreshMoney } from "../lib/useRefreshMoney";
import { Card } from "./Card";
import { CategoryIcon } from "./CategoryIcon";
import { ChipRow } from "./ChipRow";
import { Fold, Folds } from "./Fold";
import { Sheet } from "./Sheet";

const field = "w-full h-11 px-3 rounded-md bg-background border border-input text-base lg:text-sm";
const amountField = `${field} font-mono tabular-nums`;
const pill = "inline-flex items-center gap-1.5 min-h-11 lg:min-h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer";

/** One line of the month, such as a category and what was spent on it. */
interface MonthLine {
  name: string;
  amount: number;
  /** Bucket of an expense, currency of an account. */
  extra: string;
}

/** Needs, wants and savings in %. */
const SPLITS = ["50/30/20", "60/20/20", "70/20/10"];
const value = (s: string) => (s.trim() === "" ? 0 : parseAmount(s));
const total = (lines: MonthLine[]) => lines.reduce((s, l) => s + l.amount, 0);
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * A month to edit: on top the budget, open, which is what people come for; what fills in by itself waits folded under it.
 * Each part stays `null` until it is changed. So an entry added meanwhile is not undone by saving.
 */
export function MonthEditor({ month: m, previous, rates, onDone }: { month: BudgetMonth; previous?: BudgetMonth; rates: Record<string, number>; onDone: () => void }) {
  const refresh = useRefreshMoney();
  const [startDraft, setStart] = useState<string | null>(null);
  const [incomeDraft, setIncome] = useState<string | null>(null);
  const [budgetDraft, setBudget] = useState<string | null>(null);
  const [splitDraft, setSplit] = useState<string[] | null>(null);
  const [incomesDraft, setIncomes] = useState<MonthLine[] | null>(null);
  const [spendingDraft, setSpending] = useState<MonthLine[] | null>(null);
  const [savingsDraft, setSavings] = useState<MonthLine[] | null>(null);
  const [accountsDraft, setAccounts] = useState<MonthLine[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const stored = m.expenses.map((e): MonthLine => ({ name: e.category, amount: e.amount, extra: e.bucket }));
  const start = startDraft ?? String(startedWith(m));
  const income = incomeDraft ?? String(m.total_net_income);
  const budget = budgetDraft ?? String(m.budget);
  const split = splitDraft ?? [m.goal_fundamentals_pct, m.goal_fun_pct, m.goal_future_pct].map(String);
  const incomes = incomesDraft ?? m.incomes.map((i) => ({ name: i.source, amount: i.amount, extra: "" }));
  const spending = spendingDraft ?? stored.filter((l) => l.extra !== SAVINGS_BUCKET);
  const savings = savingsDraft ?? stored.filter((l) => l.extra === SAVINGS_BUCKET);
  const accounts = accountsDraft ?? m.accounts.map((a) => ({ name: a.account, amount: a.amount, extra: a.currency || "NPR" }));

  const [own, setOwn] = useState(!SPLITS.includes(split.join("/"))); // typing the three parts
  const [needs, wants, future] = split.map(value);
  const parts = needs + wants + future;
  const likeThis = {
    ...m,
    set_aside_start: 0,
    starting_balance: value(start) || 0,
    total_net_income: incomes.length ? total(incomes) : value(income) || 0,
    budget: value(budget) || 0,
    goal_fundamentals_pct: needs || 0,
    goal_fun_pct: wants || 0,
    goal_future_pct: future || 0,
  };
  const suggestion = suggestBudget(likeThis);
  const leftBefore = previous ? monthFigures(previous).left : null;

  const changed = [startDraft, incomeDraft, budgetDraft, splitDraft, incomesDraft, spendingDraft, savingsDraft, accountsDraft].some((d) => d !== null);

  const cancel = async () => {
    if (!changed || (await askConfirm("Leave without saving?", { detail: "What you changed here is lost.", action: "Leave" }))) onDone();
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if ([start, income, budget, ...split].some((v) => Number.isNaN(value(v)))) return setError("One of the amounts is not a number.");
    if (value(budget) < 0 || likeThis.total_net_income < 0) return setError("Income and budget can't be below 0.");
    if (Math.abs(parts - 100) > 0.01) return setError("Needs, wants and savings must add up to 100%.");
    setBusy(true);
    setError("");
    try {
      await updateBudgetMonth(m.id, {
        // Shown and typed without the savings accounts, stored with them.
        starting_balance: value(start) + (m.set_aside_start ?? 0),
        total_net_income: likeThis.total_net_income,
        budget: value(budget),
        goal_fundamentals_pct: needs,
        goal_fun_pct: wants,
        goal_future_pct: future,
        incomes: incomes.map((l) => ({ source: l.name, amount: l.amount })),
        expenses: [...spending, ...savings].map((l) => ({ category: l.name, bucket: l.extra, amount: l.amount })),
        accounts: accounts.map((l) => ({ account: l.name, amount: l.amount, currency: l.extra })),
      });
      await refresh();
      onDone();
    } catch (err) {
      setError(errorMessage(err, "Could not save. Nothing was changed."));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <form id="month" onSubmit={save}>
        <Card className="py-2">
          <Folds>
            <Fold icon={Wallet} label="Budget" hint="The most you want to spend" value={formatNPR(likeThis.budget)} startOpen>
              <Amount label="Budget for the month" value={budget} onChange={setBudget} />
              {suggestion > 0 && suggestion !== value(budget) && (
                <button type="button" onClick={() => setBudget(String(suggestion))} className={pill}>
                  <span>Use the suggested <span className="amt">{formatNPR(suggestion)}</span></span>
                </button>
              )}
            </Fold>
            <Fold icon={PieChart} label="How to divide it" hint="Needs, wants, savings" value={split.map((x) => x.trim() || "0").join(" / ")} startOpen>
              <ChipRow
                label="Needs, wants and savings, in %"
                hideLabel
                value={own ? "" : split.join("/")}
                onChange={(s) => {
                  setOwn(s === "");
                  if (s) setSplit(s.split("/"));
                }}
                options={[...SPLITS.map((s) => ({ key: s, label: s.replaceAll("/", " / ") })), { key: "", label: "My own" }]}
              />
              {own && (
                <div className="grid grid-cols-3 gap-2">
                  {["Needs %", "Wants %", "Savings %"].map((label, i) => (
                    <Amount key={label} label={label} value={split[i]} onChange={(v) => setSplit(split.map((x, n) => (n === i ? v : x)))} />
                  ))}
                </div>
              )}
              {Number.isNaN(parts) ? (
                <p role="alert" className="text-sm text-destructive">One of them is not a number.</p>
              ) : Math.abs(parts - 100) > 0.01 ? (
                <p role="alert" className="text-sm text-destructive">Together they are {Math.round(parts * 100) / 100}%. They must add up to 100%.</p>
              ) : (
                <dl className="space-y-2 text-sm">
                  {bucketTargets(likeThis).map((t) => (
                    <div key={t.bucket} className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted-foreground">{bucketLabel(t.bucket)}</dt>
                      <dd className="font-mono tabular-nums font-medium">{t.basis === "budget" && !likeThis.budget ? `${t.pct}%` : formatNPR(Math.round(t.target))}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </Fold>
          </Folds>
        </Card>
      </form>

      {/* Outside the form: its sheets have forms of their own. */}
      <Card className="space-y-2 pb-2">
        <div>
          <h2 className="text-base font-bold">Correct the month</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            What you add with + fills these in by itself. Change one only when it is wrong; to fix one purchase, edit it under Transactions.
          </p>
        </div>
        <Folds>
          <Fold icon={Coins} label="Started with" value={formatNPR(likeThis.starting_balance)}>
            <Amount label="You started the month with" value={start} onChange={setStart} />
            {leftBefore !== null && value(start) !== leftBefore && (
              <button type="button" onClick={() => setStart(String(leftBefore))} className={pill}>
                <span>Use what was left last month, <span className="amt">{formatNPR(leftBefore)}</span></span>
              </button>
            )}
          </Fold>
          <Fold icon={Banknote} label="Income" hint={incomes.length ? count(incomes.length, "source", "sources") : undefined} value={formatNPR(likeThis.total_net_income)}>
            {incomes.length === 0 && <Amount label="All income this month" value={income} onChange={setIncome} />}
            <Lines what="income" hint="Salary" lines={incomes} onChange={setIncomes} icons />
          </Fold>
          <Fold icon={Receipt} label="Spending" hint={count(spending.length, "category", "categories")} value={formatNPR(total(spending))}>
            <Lines what="category" hint="Groceries" lines={spending} onChange={setSpending} icons newExtra="Fundamentals" extra={{ label: "This counts as", options: SPENDING_BUCKETS.map((b) => ({ key: b as string, label: bucketLabel(b) })) }} />
          </Fold>
          <Fold icon={Target} label="Moved to savings" value={formatNPR(total(savings))}>
            <p className="text-xs text-muted-foreground">
              Not spending. A line named like a goal also changes that goal. Below 0 means more was taken out than put in.
            </p>
            <Lines what="savings" hint="Laptop" lines={savings} onChange={setSavings} icons signed newExtra={SAVINGS_BUCKET} />
          </Fold>
          <Fold icon={Landmark} label="Account balances" value={accounts.length}>
            <Lines what="account" hint="Bank" lines={accounts} onChange={setAccounts} money signed newExtra="NPR" extra={{ label: "Currency", options: currencyOptions(rates).map((r) => ({ key: r, label: r })) }} />
          </Fold>
        </Folds>
      </Card>

      {/* Always in sight: above the bar on phones. */}
      <div className="sticky z-20 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-4 rounded-3xl bg-popover text-popover-foreground shadow-lg p-2 space-y-2">
        {error && <p role="alert" className="px-3 pt-1 text-sm text-destructive">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={cancel} className={clsx(pill, "justify-center px-6")}>Cancel</button>
          <button type="submit" form="month" disabled={busy || !changed} className="flex-1 h-11 rounded-full bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 transition cursor-pointer disabled:opacity-50 disabled:pointer-events-none">
            {busy ? "Saving..." : changed ? "Save changes" : "Nothing changed yet"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Amount({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="block text-xs text-muted-foreground mb-1">{label}</span>
      <input type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={amountField} />
    </label>
  );
}

interface LinesProps {
  /** One line, in a word: "Add income". */
  what: string;
  hint: string;
  lines: MonthLine[];
  onChange: (l: MonthLine[]) => void;
  /** A category icon in front of each line. */
  icons?: boolean;
  /** `extra` is the currency of the amount. */
  money?: boolean;
  /** May be below 0. */
  signed?: boolean;
  extra?: { label: string; options: { key: string; label: string }[] };
  newExtra?: string;
}

/** The lines to read; a click on one opens it to change or remove. Nothing is kept until Save on the page. */
function Lines({ what, hint, lines, onChange, icons, money, signed, extra, newExtra = "" }: LinesProps) {
  const [edit, setEdit] = useState<number | null>(null); // the place in `lines`; one past the end is a new line
  const isNew = edit === lines.length;
  const close = () => setEdit(null);
  return (
    <div>
      <ul className="divide-y divide-border">
        {lines.map((l, i) => (
          <li key={`${l.name}|${l.extra}|${i}`}>
            <button type="button" onClick={() => setEdit(i)} className="w-full flex items-center gap-3 min-h-14 py-2 text-left hover:bg-accent/50 active:bg-muted/50 transition-colors cursor-pointer">
              {icons && <CategoryIcon name={l.name} />}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium truncate">{l.name}</span>
                {extra && !money && <span className="block text-xs text-muted-foreground">{extra.options.find((o) => o.key === l.extra)?.label}</span>}
              </span>
              <span className="shrink-0 text-sm font-mono tabular-nums font-medium">{money ? formatMoney(l.amount, l.extra) : formatNPR(l.amount)}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setEdit(lines.length)} className={clsx(pill, "mt-2")}>
        <Plus className="size-4" />
        <span>Add {what}</span>
      </button>
      <Sheet open={edit !== null} onClose={close} title={edit === null ? "" : isNew ? `Add ${what}` : (lines[edit]?.name ?? "")}>
        {edit !== null && (
          <LineForm
            key={edit}
            line={lines[edit] ?? { name: "", amount: 0, extra: newExtra }}
            isNew={isNew}
            hint={hint}
            signed={signed}
            extra={extra}
            onDone={(l) => {
              onChange(isNew ? [...lines, l] : lines.map((x, i) => (i === edit ? l : x)));
              close();
            }}
            onRemove={() => {
              onChange(lines.filter((_, i) => i !== edit));
              close();
            }}
          />
        )}
      </Sheet>
    </div>
  );
}

function LineForm({ line, isNew, hint, signed, extra, onDone, onRemove }: { line: MonthLine; isNew: boolean; hint: string; signed?: boolean; extra?: LinesProps["extra"]; onDone: (l: MonthLine) => void; onRemove: () => void }) {
  const [name, setName] = useState(line.name);
  const [amount, setAmount] = useState(isNew ? "" : String(line.amount));
  const [kind, setKind] = useState(line.extra);
  const [error, setError] = useState("");
  const done = (e: FormEvent) => {
    e.preventDefault();
    const v = value(amount);
    if (!name.trim()) return setError("Give it a name.");
    if (Number.isNaN(v)) return setError("The amount is not a number.");
    if (v < 0 && !signed) return setError("The amount can't be below 0.");
    onDone({ name: name.trim(), amount: v, extra: kind });
  };
  return (
    <form onSubmit={done} className="space-y-4">
      <label className="block">
        <span className="block text-xs text-muted-foreground mb-1">Name</span>
        <input type="text" value={name} placeholder={hint} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      <Amount label="Amount" value={amount} onChange={setAmount} />
      {extra && <ChipRow label={extra.label} options={extra.options} value={kind} onChange={setKind} />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <button type="submit" className="w-full h-11 rounded-full bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 transition cursor-pointer">Done</button>
      {!isNew && (
        <button type="button" onClick={onRemove} className="w-full h-11 rounded-full text-primary text-sm font-medium hover:bg-accent transition cursor-pointer">Remove</button>
      )}
    </form>
  );
}
