"use client";

import { bucketLabel, bucketTargets, suggestBudget } from "../../lib/buckets";
import { monthFigures, SAVINGS_BUCKET, spendingOnly, startedWith } from "../../lib/money";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarPlus,
  ChevronDown,
  Plus,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { totalInNPR } from "../../lib/currency";
import { openQuickAdd } from "../../lib/quickAddEvent";
import { AppShell } from "../../components/AppShell";
import { BudgetCard } from "../../components/BudgetCard";
import { Card } from "../../components/Card";
import { CategoryIcon } from "../../components/CategoryIcon";
import { useRefreshMoney } from "../../components/EntrySheet";
import { Sheet } from "../../components/Sheet";
import { SpendingBreakdown } from "../../components/SpendingBreakdown";
import { SearchInput } from "../../components/SearchInput";
import {
  createBudgetMonth,
  createEntries,
  errorMessage,
  getAllAllowances,
  getBudgetCalendar,
  getBudgetWorkspace,
  getInsights,
  pickCurrentMonth,
  syncCarryOver,
  updateBudgetMonth,
  type BudgetMonth,
  type CalendarMonth,
  type CategoryExpense,
  type IncomeItem,
} from "../../api";
import { parseLabel } from "../../lib/bs";
import { allowanceAlerts, bucketAlerts, insightAlerts } from "../../lib/alerts";
import {
  formatDateRange,
  formatDaysLeft,
  formatNPR,
  formatShortDate,
  parseAmount,
  todayISO,
} from "../../lib/format";

const BUCKETS = ["Fundamentals", "Fun Bucket", "Future You"] as const;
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
  const refreshMoney = useRefreshMoney();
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
  const [editing, setEditing] = useState(false);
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
  // Goal money is moved, not spent: it is kept out of every spending list here.
  const spending = useMemo(() => spendingOnly(expenses), [expenses]);
  const savings = useMemo(() => expenses.filter((e) => e.bucket === SAVINGS_BUCKET), [expenses]);
  const incomes = useMemo(() => activeMonth?.incomes ?? [], [activeMonth]);

  const incomeTotal = incomes.length
    ? incomes.reduce((s, i) => s + i.amount, 0)
    : (activeMonth?.total_net_income ?? 0);
  // Shown and typed without the savings accounts; `save` adds them back.
  const startingBalance = activeMonth ? startedWith(activeMonth) : 0;
  const previousLeft = previousMonth ? monthFigures(previousMonth).left : 0;

  const visibleExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? spending.filter(
          (e) =>
            e.category.toLowerCase().includes(q) ||
            e.bucket.toLowerCase().includes(q),
        )
      : spending;
    return [...list].sort(
      (a, b) =>
        BUCKETS.indexOf(a.bucket as (typeof BUCKETS)[number]) -
          BUCKETS.indexOf(b.bucket as (typeof BUCKETS)[number]) ||
        b.amount - a.amount,
    );
  }, [spending, search]);

  const bucketStats = useMemo(() => {
    if (!activeMonth) return [];
    return bucketTargets(activeMonth).map(({ bucket, target }) => {
      const spent = expenses
        .filter((e) => e.bucket === bucket)
        .reduce((s, e) => s + e.amount, 0);
      return { bucket, target, spent, ratio: target > 0 ? spent / target : 0 };
    });
  }, [activeMonth, expenses]);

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

  // When the accounts hold exactly what is left, the starting money is right and the gap is a
  // correction made outside income and spending (imports have these), so there is nothing to fix.
  const inAccounts = totalInNPR(activeMonth?.accounts ?? [], data?.rates ?? { NPR: 1 }).total;
  const accountsAgree =
    (activeMonth?.accounts.length ?? 0) > 0 &&
    Math.abs(inAccounts - (activeMonth?.closing_balance ?? 0)) < 1;
  const carryMismatch =
    activeMonth && previousMonth && !accountsAgree
      ? Math.abs(startingBalance - previousLeft) >=
        0.5
      : false;

  const flash = (kind: "error" | "ok", text: string) => {
    setMessage({ kind, text });
    if (kind === "ok") setTimeout(() => setMessage(null), 4000);
  };

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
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
        starting_balance: (patch.startingBalance ?? startingBalance) + (activeMonth.set_aside_start ?? 0),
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

  const handleEditExpenseAmount = async (
    target: CategoryExpense,
    raw: string,
  ) => {
    const amt = parseAmount(raw);
    if (amt === target.amount) return;
    // A savings line is below 0 when more came out of a goal than went in.
    if (Number.isNaN(amt) || (amt < 0 && target.bucket !== SAVINGS_BUCKET)) return flash("error", "Amounts must be a number, 0 or more.");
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

  // Entries added here are dated inside the month being looked at.
  const entryDate = !activeMonth || activeMonth.is_current ? undefined : activeMonth.start_date.slice(0, 10);

  const handleCopyIncome = async () => {
    if (!previousMonth || previousMonth.incomes.length === 0) return;
    setSaving(true);
    try {
      await createEntries(
        previousMonth.incomes
          .filter((i) => i.amount > 0)
          .map((i) => ({
            kind: "income",
            category: i.source,
            name: "",
            amount: i.amount,
            date: entryDate ?? todayISO(),
            account: "",
            to_account: "",
            bucket: "",
            note: "",
          })),
      );
      await refreshMoney();
      flash("ok", `Copied income from ${previousMonth.name}.`);
    } catch (e) {
      flash("error", errorMessage(e, "Could not copy the income."));
    } finally {
      setSaving(false);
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
        : startingBalance;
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
      await syncCarryOver(activeMonth.id);
      await refresh();
      setDraft(null);
      flash("ok", `Starting balance set to ${formatNPR(previousLeft)}.`);
    } catch (e) {
      flash("error", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const handleAddMonth = async (m: CalendarMonth) => {
    setSaving(true);
    try {
      const created = await createBudgetMonth({
        calendar: parseLabel(m.name)?.calendar ?? "nepali",
        bs_year: m.bs_year,
        bs_month: m.bs_month,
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
        className="flex items-center gap-2 h-11 lg:h-9 px-3.5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
      >
        <CalendarPlus className="size-4" />
        <span>Add month</span>
      </button>
    </>
  );

  /** One category total that can be retyped or removed. */
  const totalRow = (exp: CategoryExpense) => (
    <div
      key={`${activeMonth?.id}-${exp.bucket}-${exp.category}-${exp.amount}`}
      className="flex items-center justify-between min-h-14 py-2 gap-3"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground truncate">
          {exp.category}
        </p>
        <p className="text-xs text-muted-foreground">
          {bucketLabel(exp.bucket)}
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
  );

  return (
    <AppShell
      title="Budget"
      subtitle={
        activeMonth
          ? `${activeMonth.name} • ${formatDateRange(activeMonth.start_date, activeMonth.end_date)} • ${formatDaysLeft(activeMonth.days_left, activeMonth.days)}`
          : "Months start automatically"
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
          No months yet. Reload this page to start the current month.
        </p>
      ) : (
        <div className="space-y-4 max-w-4xl mx-auto">
          <BudgetCard month={activeMonth} outlook={activeMonth.is_current ? data?.outlook : null} />

          <Card className="space-y-4 empty:hidden">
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
                    {formatNPR(previousLeft)}
                  </span>
                  , but this month starts with{" "}
                  <span className="font-mono tabular-nums font-medium text-foreground">
                    {formatNPR(startingBalance)}
                  </span>
                  .
                </p>
                <button
                  type="button"
                  onClick={handleSyncCarryOver}
                  disabled={saving}
                  className="h-9 px-3 rounded-full bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  Use <span className="amt">{formatNPR(previousLeft)}</span>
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
              <span>Change budget or starting money</span>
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
                        String(startingBalance)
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
                    {(() => {
                      const incomeNow = activeDraft?.income !== undefined ? parseAmount(activeDraft.income) : incomeTotal;
                      const startNow = activeDraft?.startingBalance !== undefined ? parseAmount(activeDraft.startingBalance) : startingBalance;
                      if (Number.isNaN(incomeNow) || Number.isNaN(startNow)) return null;
                      const suggested = suggestBudget({
                        ...activeMonth,
                        starting_balance: startNow,
                        set_aside_start: 0,
                        total_net_income: incomeNow,
                      });
                      if (suggested <= 0 || suggested === activeMonth.budget) return null;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({ ...activeDraft, monthId: activeMonth.id, budget: String(suggested) })
                          }
                          className="mt-1.5 text-xs text-primary hover:opacity-80 cursor-pointer text-left"
                        >
                          Suggested {formatNPR(suggested)}: {activeMonth.goal_fundamentals_pct + activeMonth.goal_fun_pct}% of
                          income plus carry-over. Use it
                        </button>
                      );
                    })()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSaveSummary}
                  disabled={saving || !activeDraft}
                  className="flex items-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  <Save className="size-4" />
                  <span>{saving ? "Saving..." : "Save"}</span>
                </button>
              </div>
            )}
          </Card>

          {/* Bucket targets */}
          <Card className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Needs and wants
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {activeMonth.budget > 0
                  ? "They split your budget. Change how in Settings. Savings are under Goals."
                  : "Set a monthly budget under “Change budget or starting money” to see how much each should get."}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {bucketTargets(activeMonth).filter((bt) => bt.bucket !== SAVINGS_BUCKET).map((bt) => {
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
                        {bucketLabel(bucket)}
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
          </Card>

          {/* Expenses */}
          <Card className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-foreground">Where it went</h2>
              {expenses.length > 0 && (
                <button
                  type="button"
                  aria-pressed={editing}
                  onClick={() => setEditing((v) => !v)}
                  className="h-10 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                >
                  {editing ? "Done" : "Edit totals"}
                </button>
              )}
            </div>

            {!editing && spending.length > 0 && <SpendingBreakdown expenses={expenses} />}
            {spending.length === 0 && (
              <p className="text-sm text-muted-foreground">Nothing spent yet.</p>
            )}

              <button
                type="button"
                onClick={() => openQuickAdd("expense", entryDate)}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 h-11 px-5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
              >
                <Plus className="size-4" />
                <span>Add spending</span>
              </button>

            {editing && expenses.length > 0 && (
              <>
            <p className="text-sm text-muted-foreground">
              Type a new total for a category. Single entries under Transactions stay as they are, so to fix one purchase,
              edit it there.
            </p>
              {spending.length > 5 && (
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search expenses..."
                  className="sm:max-w-xs"
                />
              )}


            {visibleExpenses.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                {search.trim()
                  ? `No expenses matching "${search}".`
                  : "No expenses yet. Add the first one above — adding the same category again adds to it."}
              </p>
            ) : (
              <div className="divide-y divide-border">
                {visibleExpenses.map(totalRow)}
              </div>
            )}
            {savings.length > 0 && !search.trim() && (
              <div>
                <h3 className="text-sm font-bold">Moved to savings</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Not spending. A line named like a goal also changes that goal. Below 0 means more was taken out than put in.</p>
                <div className="divide-y divide-border">{savings.map(totalRow)}</div>
              </div>
            )}
              </>
            )}
          </Card>

          {/* Income */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">
                Income
              </h2>
              {incomes.length === 0 &&
                previousMonth &&
                previousMonth.incomes.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyIncome}
                    disabled={saving}
                    className="h-9 px-3 rounded-full bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                  >
                    Copy from {previousMonth.name}
                  </button>
                )}
            </div>

              <button
                type="button"
                onClick={() => openQuickAdd("income", entryDate)}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 h-11 px-5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
              >
                <Plus className="size-4" />
                <span>Add income</span>
              </button>

            {incomes.length > 0 && (
              <div className="divide-y divide-border">
                {incomes.map((inc, idx) => (
                  <div
                    key={`${activeMonth.id}-${inc.source}-${inc.amount}`}
                    className="flex items-center justify-between min-h-12 py-2 gap-3"
                  >
                    <span className="flex items-center gap-3 min-w-0 text-sm font-medium text-foreground">
                      <CategoryIcon name={inc.source} />
                      <span className="truncate">{inc.source}</span>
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
          </Card>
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

      <Sheet
        open={isAddMonthOpen}
        onClose={() => setIsAddMonthOpen(false)}
        title="Add a month"
        subtitle="Each new month starts on its own. Use this to fill a gap or prepare next month; balances carry over."
      >
        {calendarLoading && !calendar ? (
          <div className="space-y-2">
            <div className="h-12 rounded-md bg-muted animate-pulse" />
            <div className="h-12 rounded-md bg-muted animate-pulse" />
          </div>
        ) : addableMonths.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">
            Every month up to next month is already added.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {addableMonths.map((m) => (
              <button
                key={m.name}
                type="button"
                disabled={saving}
                onClick={() => handleAddMonth(m)}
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
      </Sheet>
    </AppShell>
  );
}
