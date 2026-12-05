"use client";

import { splitExpenses } from "../../lib/money";
import { bucketTargets } from "../../lib/buckets";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarPlus,
  ChevronDown,
  Plus,
  Save,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { AppShell } from "../../components/AppShell";
import { SearchInput } from "../../components/SearchInput";
import {
  createBudgetMonth,
  errorMessage,
  getAllAllowances,
  getBudgetCalendar,
  getBudgetWorkspace,
  getInsights,
  pickCurrentMonth,
  syncCarryOver,
  updateBudgetMonth,
  type BudgetMonth,
  type CategoryExpense,
  type IncomeItem,
} from "../../api";
import { allowanceAlerts, bucketAlerts, insightAlerts } from "../../lib/alerts";
import {
  formatDateRange,
  formatDaysLeft,
  formatNPR,
  formatShortDate,
  parseAmount,
} from "../../lib/format";

const BUCKETS = ["Fundamentals", "Fun Bucket", "Future You"] as const;
const INCOME_PRESETS = ["Salary", "Investment", "Shops", "Freelance", "Bonus"];
const inputClass =
  "h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm";
const amountClass = `${inputClass} font-mono tabular-nums`;

interface Draft {
  monthId: string;
  startingBalance?: string;
  budget?: string;
  income?: string;
}

export default function WorkbookPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });

  const months = useMemo(() => data?.months ?? [], [data]);
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("month") ?? "";
  });
  const activeMonth: BudgetMonth | undefined =
    months.find((m) => m.id === selectedId) ?? pickCurrentMonth(months);
  const previousMonth: BudgetMonth | undefined = activeMonth
    ? months[months.findIndex((m) => m.id === activeMonth.id) + 1]
    : undefined;

  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    kind: "error" | "ok";
    text: string;
  } | null>(null);
  const [undo, setUndo] = useState<{
    label: string;
    expenses?: CategoryExpense[];
    incomes?: IncomeItem[];
  } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [newCatName, setNewCatName] = useState("");
  const [newCatBucket, setNewCatBucket] = useState<string>("Fundamentals");
  const [bucketTouched, setBucketTouched] = useState(false);
  const [newCatAmt, setNewCatAmt] = useState("");
  const [newIncSource, setNewIncSource] = useState("");
  const [newIncAmt, setNewIncAmt] = useState("");
  const categoryInput = useRef<HTMLInputElement>(null);

  const [isAddMonthOpen, setIsAddMonthOpen] = useState(false);
  const { data: calendar, isFetching: calendarLoading } = useQuery({
    queryKey: ["budget-calendar", months.length],
    queryFn: getBudgetCalendar,
    enabled: isAddMonthOpen,
    retry: false,
  });
  const addableMonths = useMemo(
    () => (calendar ?? []).filter((m) => !m.exists),
    [calendar],
  );

  useEffect(() => {
    return () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    };
  }, []);

  const activeDraft = draft && draft.monthId === activeMonth?.id ? draft : null;
  const expenses = useMemo(() => activeMonth?.expenses ?? [], [activeMonth]);
  const incomes = useMemo(() => activeMonth?.incomes ?? [], [activeMonth]);

  const { spent: totalExpense, saved: totalSaved } = useMemo(
    () => splitExpenses(expenses),
    [expenses],
  );
  const incomeTotal = incomes.length
    ? incomes.reduce((s, i) => s + i.amount, 0)
    : (activeMonth?.total_net_income ?? 0);
  const startingBalance = activeMonth?.starting_balance ?? 0;
  const left = startingBalance + incomeTotal - totalExpense - totalSaved;

  // Category -> most-used bucket, so typing "Groceries" picks "Fundamentals" on its own.
  const knownCategories = useMemo(() => {
    const counts = new Map<string, Map<string, number>>();
    const display = new Map<string, string>();
    for (const m of months) {
      for (const e of m.expenses ?? []) {
        const key = e.category.toLowerCase();
        display.set(key, display.get(key) ?? e.category);
        const perBucket = counts.get(key) ?? new Map<string, number>();
        perBucket.set(e.bucket, (perBucket.get(e.bucket) ?? 0) + 1);
        counts.set(key, perBucket);
      }
    }
    const result = new Map<string, { name: string; bucket: string }>();
    for (const [key, perBucket] of counts) {
      const best = [...perBucket.entries()].sort((a, b) => b[1] - a[1])[0][0];
      result.set(key, { name: display.get(key) ?? key, bucket: best });
    }
    return result;
  }, [months]);

  const visibleExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? expenses.filter(
          (e) =>
            e.category.toLowerCase().includes(q) ||
            e.bucket.toLowerCase().includes(q),
        )
      : expenses;
    return [...list].sort(
      (a, b) =>
        BUCKETS.indexOf(a.bucket as (typeof BUCKETS)[number]) -
          BUCKETS.indexOf(b.bucket as (typeof BUCKETS)[number]) ||
        b.amount - a.amount,
    );
  }, [expenses, search]);

  const bucketStats = useMemo(() => {
    if (!activeMonth) return [];
    return bucketTargets(activeMonth).map(({ bucket, target }) => {
      const spent = expenses
        .filter((e) => e.bucket === bucket)
        .reduce((s, e) => s + e.amount, 0);
      return { bucket, target, spent, ratio: target > 0 ? spent / target : 0 };
    });
  }, [activeMonth, expenses]);

  // What you can spend each remaining day without touching the savings still owed to "Future You".
  const savingsStillOwed = Math.max(
    0,
    (bucketStats.find((b) => b.bucket === "Future You")?.target ?? 0) -
      (bucketStats.find((b) => b.bucket === "Future You")?.spent ?? 0),
  );
  const spendable = left - savingsStillOwed;
  const safePerDay =
    activeMonth?.is_current && activeMonth.days_left > 0
      ? spendable / activeMonth.days_left
      : null;

  // Warnings: 80% / 100% of a bucket target or a category limit, plus unusual spending.
  const { data: insights } = useQuery({
    queryKey: ["insights"],
    queryFn: getInsights,
    retry: false,
  });
  const { data: allowances } = useQuery({
    queryKey: ["allowances", "all"],
    queryFn: getAllAllowances,
    retry: false,
  });
  const alerts = useMemo(() => {
    if (!activeMonth?.is_current) return [];
    return [
      ...bucketAlerts(bucketStats, activeMonth.days, activeMonth.days_left, activeMonth.id),
      ...allowanceAlerts(allowances ?? [], activeMonth.id),
      ...insightAlerts(insights),
    ];
  }, [activeMonth, bucketStats, allowances, insights]);

  const carryMismatch =
    activeMonth && previousMonth
      ? Math.abs(activeMonth.starting_balance - previousMonth.closing_balance) >=
        0.5
      : false;

  const flash = (kind: "error" | "ok", text: string) => {
    setMessage({ kind, text });
    if (kind === "ok") setTimeout(() => setMessage(null), 4000);
  };

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
      queryClient.invalidateQueries({ queryKey: ["xlsx-prediction"] }),
      queryClient.invalidateQueries({ queryKey: ["insights"] }),
      queryClient.invalidateQueries({ queryKey: ["allowances"] }),
    ]);

  const save = async (patch: {
    expenses?: CategoryExpense[];
    incomes?: IncomeItem[];
    startingBalance?: number;
    budget?: number;
    totalNetIncome?: number;
  }): Promise<boolean> => {
    if (!activeMonth) return false;
    const nextIncomes = patch.incomes ?? incomes;
    const nextIncome = nextIncomes.length
      ? nextIncomes.reduce((s, i) => s + i.amount, 0)
      : (patch.totalNetIncome ?? activeMonth.total_net_income);
    setSaving(true);
    try {
      await updateBudgetMonth(activeMonth.id, {
        starting_balance: patch.startingBalance ?? activeMonth.starting_balance,
        total_net_income: nextIncome,
        budget: patch.budget ?? activeMonth.budget,
        goal_fundamentals_pct: activeMonth.goal_fundamentals_pct,
        goal_fun_pct: activeMonth.goal_fun_pct,
        goal_future_pct: activeMonth.goal_future_pct,
        incomes: nextIncomes,
        expenses: patch.expenses ?? expenses,
        accounts: activeMonth.accounts ?? [],
      });
      await refresh();
      return true;
    } catch (e) {
      flash("error", errorMessage(e, "Could not save. Your change was not applied."));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const offerUndo = (value: NonNullable<typeof undo>) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo(value);
    undoTimer.current = setTimeout(() => setUndo(null), 8000);
  };

  const handleCategoryChange = (value: string) => {
    setNewCatName(value);
    const known = knownCategories.get(value.trim().toLowerCase());
    if (known && !bucketTouched) setNewCatBucket(known.bucket);
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseAmount(newCatAmt);
    const name = newCatName.trim();
    if (!activeMonth) return;
    if (!name) return flash("error", "Enter a category, e.g. Groceries.");
    if (!(amt > 0)) return flash("error", "Enter an amount greater than zero.");

    const idx = expenses.findIndex(
      (x) =>
        x.category.toLowerCase() === name.toLowerCase() &&
        x.bucket === newCatBucket,
    );
    const next =
      idx >= 0
        ? expenses.map((x, i) =>
            i === idx ? { ...x, amount: x.amount + amt } : x,
          )
        : [...expenses, { category: name, bucket: newCatBucket, amount: amt }];

    if (await save({ expenses: next })) {
      setMessage(null);
      setNewCatName("");
      setNewCatAmt("");
      setBucketTouched(false);
      categoryInput.current?.focus();
    }
  };

  const handleEditExpenseAmount = async (
    target: CategoryExpense,
    raw: string,
  ) => {
    const amt = parseAmount(raw);
    if (!(amt >= 0)) return flash("error", "Amounts must be a number, 0 or more.");
    if (amt === target.amount) return;
    await save({
      expenses: expenses.map((x) =>
        x.category === target.category && x.bucket === target.bucket
          ? { ...x, amount: amt }
          : x,
      ),
    });
  };

  const handleRemoveExpense = async (target: CategoryExpense) => {
    const before = expenses;
    const next = expenses.filter(
      (x) => !(x.category === target.category && x.bucket === target.bucket),
    );
    if (await save({ expenses: next })) {
      offerUndo({ label: `Removed ${target.category}`, expenses: before });
    }
  };

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseAmount(newIncAmt);
    const src = newIncSource.trim();
    if (!activeMonth) return;
    if (!src) return flash("error", "Enter an income source, e.g. Salary.");
    if (!(amt > 0)) return flash("error", "Enter an amount greater than zero.");

    const idx = incomes.findIndex(
      (i) => i.source.toLowerCase() === src.toLowerCase(),
    );
    const next =
      idx >= 0
        ? incomes.map((i, n) => (n === idx ? { ...i, amount: i.amount + amt } : i))
        : [...incomes, { source: src, amount: amt }];
    if (await save({ incomes: next })) {
      setMessage(null);
      setNewIncSource("");
      setNewIncAmt("");
    }
  };

  const handleEditIncomeAmount = async (index: number, raw: string) => {
    const amt = parseAmount(raw);
    if (!(amt >= 0)) return flash("error", "Amounts must be a number, 0 or more.");
    if (amt === incomes[index].amount) return;
    await save({
      incomes: incomes.map((i, n) => (n === index ? { ...i, amount: amt } : i)),
    });
  };

  const handleRemoveIncome = async (index: number) => {
    const before = incomes;
    const removed = incomes[index];
    if (await save({ incomes: incomes.filter((_, n) => n !== index) })) {
      offerUndo({ label: `Removed ${removed.source}`, incomes: before });
    }
  };

  const handleCopyIncome = async () => {
    if (!previousMonth || previousMonth.incomes.length === 0) return;
    if (await save({ incomes: previousMonth.incomes })) {
      flash("ok", `Copied income from ${previousMonth.name}.`);
    }
  };

  const handleUndo = async () => {
    if (!undo) return;
    const { expenses: e, incomes: i } = undo;
    setUndo(null);
    await save({ expenses: e, incomes: i });
  };

  const handleSaveSummary = async () => {
    if (!activeMonth || !activeDraft) return;
    const start =
      activeDraft.startingBalance !== undefined
        ? parseAmount(activeDraft.startingBalance)
        : activeMonth.starting_balance;
    const budget =
      activeDraft.budget !== undefined
        ? parseAmount(activeDraft.budget)
        : activeMonth.budget;
    const income =
      activeDraft.income !== undefined
        ? parseAmount(activeDraft.income)
        : activeMonth.total_net_income;
    if (Number.isNaN(start) || Number.isNaN(budget) || Number.isNaN(income)) {
      return flash("error", "Balance, income and budget must be numbers.");
    }
    if (budget < 0 || income < 0) {
      return flash("error", "Income and budget cannot be negative.");
    }
    if (
      await save({
        startingBalance: start,
        budget,
        totalNetIncome: income,
      })
    ) {
      setDraft(null);
      flash("ok", "Saved.");
    }
  };

  const handleSyncCarryOver = async () => {
    if (!activeMonth) return;
    setSaving(true);
    try {
      const res = await syncCarryOver(activeMonth.id);
      await refresh();
      setDraft(null);
      flash("ok", `Starting balance set to ${formatNPR(res.starting_balance)}.`);
    } catch (e) {
      flash("error", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const handleAddMonth = async (bsYear: number, bsMonth: number) => {
    setSaving(true);
    try {
      const created = await createBudgetMonth({
        bs_year: bsYear,
        bs_month: bsMonth,
      });
      await refresh();
      setSelectedId(created.id);
      setIsAddMonthOpen(false);
      flash("ok", `${created.name} added with balances carried over.`);
    } catch (e) {
      flash("error", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const actions = (
    <>
      {months.length > 0 && (
        <select
          aria-label="Select month"
          value={activeMonth?.id ?? ""}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setDraft(null);
            setSearch("");
            setMessage(null);
          }}
          className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-sm text-foreground"
        >
          {months.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
              {m.is_current ? " (this month)" : ""}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        onClick={() => setIsAddMonthOpen(true)}
        className="flex items-center gap-2 h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
      >
        <CalendarPlus className="size-4" />
        <span>Add month</span>
      </button>
    </>
  );

  return (
    <AppShell
      title="Nepali Monthly Workbook"
      subtitle={
        activeMonth
          ? `${activeMonth.name} • ${formatDateRange(activeMonth.start_date, activeMonth.end_date)} • ${formatDaysLeft(activeMonth.days_left, activeMonth.days)}`
          : "Months start automatically from the Nepali calendar"
      }
      actions={actions}
    >
      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`mb-4 text-sm ${message.kind === "error" ? "text-destructive" : "text-primary"}`}
        >
          {message.text}
        </p>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-20 rounded-md bg-muted animate-pulse" />
          <div className="h-64 rounded-md bg-muted animate-pulse" />
        </div>
      ) : loadError ? (
        <p className="py-12 text-sm text-destructive">
          {errorMessage(loadError, "Could not load your budget.")}
        </p>
      ) : !activeMonth ? (
        <p className="py-12 text-sm text-muted-foreground">
          No months yet. Reload this page to start the current Nepali month.
        </p>
      ) : (
        <div className="space-y-8">
          {/* Overview */}
          <section className="space-y-4 pb-6 border-b border-border">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-6">
              <div>
                <p className="text-xs text-muted-foreground">
                  {previousMonth ? "Carried over" : "Starting balance"}
                </p>
                <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
                  {formatNPR(startingBalance)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Income</p>
                <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-primary mt-1">
                  {formatNPR(incomeTotal)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Spent</p>
                <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
                  {formatNPR(totalExpense)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Saved (Future You)</p>
                <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-primary mt-1">
                  {formatNPR(totalSaved)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Left (carries to next month)
                </p>
                <p
                  className={`text-xl lg:text-2xl font-mono tabular-nums font-bold mt-1 ${
                    left >= 0 ? "text-primary" : "text-destructive"
                  }`}
                >
                  {formatNPR(left)}
                </p>
              </div>
            </div>

            {safePerDay !== null && activeMonth && (
              <p
                className={`text-sm ${safePerDay >= 0 ? "text-foreground" : "text-destructive"}`}
              >
                {safePerDay >= 0 ? (
                  <>
                    You can safely spend{" "}
                    <span className="font-mono tabular-nums font-bold">
                      {formatNPR(safePerDay)}
                    </span>{" "}
                    a day for the next {activeMonth.days_left}{" "}
                    {activeMonth.days_left === 1 ? "day" : "days"}.
                  </>
                ) : (
                  <>
                    You are{" "}
                    <span className="font-mono tabular-nums font-bold">
                      {formatNPR(-spendable)}
                    </span>{" "}
                    over what is available this month.
                  </>
                )}
                {savingsStillOwed > 0 && (
                  <span className="text-muted-foreground">
                    {" "}
                    (<span className="amt">{formatNPR(savingsStillOwed)}</span> is kept back for Future You.)
                  </span>
                )}
              </p>
            )}

            {alerts.map((a) => (
              <p
                key={a.key}
                role="status"
                className={`text-sm font-medium ${a.level === "over" ? "text-destructive" : "text-foreground"}`}
              >
                {a.text}
              </p>
            ))}

            {carryMismatch && previousMonth && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                <p className="text-muted-foreground">
                  {previousMonth.name} ended with{" "}
                  <span className="font-mono tabular-nums font-medium text-foreground">
                    {formatNPR(previousMonth.closing_balance)}
                  </span>
                  , but this month starts with{" "}
                  <span className="font-mono tabular-nums font-medium text-foreground">
                    {formatNPR(activeMonth.starting_balance)}
                  </span>
                  .
                </p>
                <button
                  type="button"
                  onClick={handleSyncCarryOver}
                  disabled={saving}
                  className="h-9 px-3 rounded-md bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  Use <span className="amt">{formatNPR(previousMonth.closing_balance)}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSummaryOpen((o) => !o)}
              aria-expanded={summaryOpen}
              className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ChevronDown
                className={`size-4 transition-transform duration-200 ${summaryOpen ? "rotate-180" : ""}`}
              />
              <span>Correct balance &amp; budget</span>
            </button>

            {summaryOpen && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">
                      Starting balance (NPR)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={
                        activeDraft?.startingBalance ??
                        String(activeMonth.starting_balance)
                      }
                      onChange={(e) =>
                        setDraft({
                          ...activeDraft,
                          monthId: activeMonth.id,
                          startingBalance: e.target.value,
                        })
                      }
                      className={`w-full ${amountClass}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">
                      Total income (NPR)
                      {incomes.length > 0 && " • from sources below"}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      readOnly={incomes.length > 0}
                      value={
                        incomes.length > 0
                          ? String(incomeTotal)
                          : (activeDraft?.income ??
                            String(activeMonth.total_net_income))
                      }
                      onChange={(e) =>
                        setDraft({
                          ...activeDraft,
                          monthId: activeMonth.id,
                          income: e.target.value,
                        })
                      }
                      className={`w-full ${amountClass} read-only:opacity-70`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">
                      Monthly budget (NPR)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={activeDraft?.budget ?? String(activeMonth.budget)}
                      onChange={(e) =>
                        setDraft({
                          ...activeDraft,
                          monthId: activeMonth.id,
                          budget: e.target.value,
                        })
                      }
                      className={`w-full ${amountClass}`}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSaveSummary}
                  disabled={saving || !activeDraft}
                  className="flex items-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  <Save className="size-4" />
                  <span>{saving ? "Saving..." : "Save"}</span>
                </button>
              </div>
            )}
          </section>

          {/* Bucket targets */}
          <section className="space-y-4 pb-6 border-b border-border">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Bucket targets ({activeMonth.goal_fundamentals_pct} /{" "}
                {activeMonth.goal_fun_pct} / {activeMonth.goal_future_pct})
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {activeMonth.budget > 0
                  ? "Future You is a share of income plus carry-over. Fundamentals and Fun split your budget. Change the split in Settings."
                  : "Set a monthly budget under “Correct balance & budget” to see targets."}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {bucketTargets(activeMonth).map((bt) => {
                const bucket = bt.bucket;
                const targetAmt = bt.target;
                const spentAmt = expenses
                  .filter((e) => e.bucket === bucket)
                  .reduce((s, e) => s + e.amount, 0);
                const pct =
                  targetAmt > 0
                    ? Math.min(100, Math.round((spentAmt / targetAmt) * 100))
                    : 0;
                return (
                  <div key={bucket} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {bucket} ({bt.pct}%)
                      </span>
                      <span className="text-xs font-mono tabular-nums text-muted-foreground">
                        {formatNPR(spentAmt)} / {formatNPR(targetAmt)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          targetAmt > 0 && spentAmt > targetAmt
                            ? "bg-destructive"
                            : "bg-primary"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Income */}
          <section className="space-y-4 pb-6 border-b border-border">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">
                Income ({activeMonth.name})
              </h2>
              {incomes.length === 0 &&
                previousMonth &&
                previousMonth.incomes.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyIncome}
                    disabled={saving}
                    className="h-9 px-3 rounded-md bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                  >
                    Copy from {previousMonth.name}
                  </button>
                )}
            </div>

            <form
              onSubmit={handleAddIncome}
              className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 max-w-2xl"
            >
              <input
                type="text"
                list="income-presets"
                placeholder="Source (e.g. Salary)"
                value={newIncSource}
                onChange={(e) => setNewIncSource(e.target.value)}
                className={inputClass}
              />
              <datalist id="income-presets">
                {INCOME_PRESETS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Amount (NPR)"
                value={newIncAmt}
                onChange={(e) => setNewIncAmt(e.target.value)}
                className={amountClass}
              />
              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
              >
                <Plus className="size-4" />
                <span>Add income</span>
              </button>
            </form>

            {incomes.length > 0 && (
              <div className="divide-y divide-border">
                {incomes.map((inc, idx) => (
                  <div
                    key={`${activeMonth.id}-${inc.source}-${inc.amount}`}
                    className="flex items-center justify-between min-h-12 py-2 gap-3"
                  >
                    <span className="text-sm font-medium text-foreground">
                      {inc.source}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`${inc.source} amount`}
                        defaultValue={String(inc.amount)}
                        onBlur={(e) => handleEditIncomeAmount(idx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        className={`w-28 text-right ${amountClass} text-primary`}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveIncome(idx)}
                        aria-label={`Remove ${inc.source}`}
                        className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Expenses */}
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-foreground">
                Expenses ({activeMonth.name} • {expenses.length})
              </h2>
              {expenses.length > 5 && (
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search category or bucket..."
                  className="sm:max-w-xs"
                />
              )}
            </div>

            <form
              onSubmit={handleAddExpense}
              className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_1fr_auto] gap-3 max-w-3xl"
            >
              <input
                ref={categoryInput}
                type="text"
                list="known-categories"
                placeholder="Category (e.g. Groceries)"
                value={newCatName}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className={inputClass}
              />
              <datalist id="known-categories">
                {[...knownCategories.values()].map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>
              <select
                aria-label="Bucket"
                value={newCatBucket}
                onChange={(e) => {
                  setNewCatBucket(e.target.value);
                  setBucketTouched(true);
                }}
                className={inputClass}
              >
                {BUCKETS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Amount (NPR)"
                value={newCatAmt}
                onChange={(e) => setNewCatAmt(e.target.value)}
                className={amountClass}
              />
              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
              >
                <Plus className="size-4" />
                <span>Add</span>
              </button>
            </form>

            {visibleExpenses.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                {search.trim()
                  ? `No expenses matching "${search}".`
                  : "No expenses yet. Add the first one above — adding the same category again adds to it."}
              </p>
            ) : (
              <div className="divide-y divide-border">
                {visibleExpenses.map((exp) => (
                  <div
                    key={`${activeMonth.id}-${exp.bucket}-${exp.category}-${exp.amount}`}
                    className="flex items-center justify-between min-h-14 py-2 gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {exp.category}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {exp.bucket}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`${exp.category} amount`}
                        defaultValue={String(exp.amount)}
                        onBlur={(e) =>
                          handleEditExpenseAmount(exp, e.target.value)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        className={`w-28 text-right ${amountClass}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveExpense(exp)}
                        aria-label={`Remove ${exp.category}`}
                        className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Undo toast */}
      <AnimatePresence>
        {undo && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.16 }}
            className="fixed left-4 bottom-[calc(8rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:left-auto lg:right-24 z-40 flex items-center gap-3 rounded-lg bg-popover text-popover-foreground border border-border shadow-md pl-4 pr-2 py-2 text-sm"
          >
            <span>{undo.label}</span>
            <button
              type="button"
              onClick={handleUndo}
              className="flex items-center gap-1.5 h-9 px-3 rounded-md text-primary font-medium hover:bg-accent transition cursor-pointer"
            >
              <Undo2 className="size-4" />
              <span>Undo</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add month: bottom sheet on mobile, dialog on desktop */}
      <AnimatePresence>
        {isAddMonthOpen && (
          <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center lg:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsAddMonthOpen(false)}
              className="absolute inset-0 bg-black/30 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.18 }}
              role="dialog"
              aria-label="Add a Nepali month"
              className="relative w-full lg:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-xl lg:rounded-xl bg-popover text-popover-foreground border-t lg:border border-border shadow-lg p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pb-6"
            >
              <div className="lg:hidden h-1 w-9 rounded-full bg-muted-foreground/30 mx-auto mb-4" />
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-balance">Add a month</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Each new Nepali month starts on its own. Use this to fill a
                    gap or prepare next month — balances carry over.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddMonthOpen(false)}
                  aria-label="Close"
                  className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:bg-accent cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              {calendarLoading && !calendar ? (
                <div className="space-y-2">
                  <div className="h-12 rounded-md bg-muted animate-pulse" />
                  <div className="h-12 rounded-md bg-muted animate-pulse" />
                </div>
              ) : addableMonths.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  Every month up to next month is already in your workbook.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {addableMonths.map((m) => (
                    <button
                      key={m.name}
                      type="button"
                      disabled={saving}
                      onClick={() => handleAddMonth(m.bs_year, m.bs_month)}
                      className="w-full flex items-center justify-between gap-3 min-h-14 py-2 text-left hover:bg-accent/50 active:bg-muted/50 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span className="text-sm font-medium">{m.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatShortDate(m.start_date)} →{" "}
                        {formatShortDate(m.end_date)} · {m.days} days
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
