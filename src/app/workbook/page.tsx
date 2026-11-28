"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, Save, Plus, Trash2, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { AppShell } from "../../components/AppShell";
import {
  getBudgetWorkspace,
  createBudgetMonth,
  updateBudgetMonth,
  type BudgetMonth,
  type CategoryExpense,
  type IncomeItem,
} from "../../api";
import { formatDateRange, formatNPR } from "../../lib/format";

const BUCKETS = ["Fundamentals", "Fun Bucket", "Future You"] as const;
const INCOME_PRESETS = ["Salary", "Investment", "Shops", "Freelance", "Bonus"];

export default function WorkbookPage() {
  const { data, isLoading, refetch } = useQuery({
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
    months.find((m) => m.id === selectedId) ?? months[0];

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newYear, setNewYear] = useState(2026);
  const [newMonth, setNewMonth] = useState(1);
  const [newIncome, setNewIncome] = useState(0);
  const [newBudget, setNewBudget] = useState(0);

  const [editIncome, setEditIncome] = useState<number | null>(null);
  const [editBudget, setEditBudget] = useState<number | null>(null);
  const [editStartBal, setEditStartBal] = useState<number | null>(null);

  const [newCatName, setNewCatName] = useState("");
  const [newCatBucket, setNewCatBucket] = useState<string>("Fundamentals");
  const [newCatAmt, setNewCatAmt] = useState("");
  const [newIncSource, setNewIncSource] = useState("");
  const [newIncAmt, setNewIncAmt] = useState("");
  const [saving, setSaving] = useState(false);

  const totalExpense = useMemo(
    () => (activeMonth?.expenses ?? []).reduce((s, e) => s + e.amount, 0),
    [activeMonth],
  );

  const computedIncomeTotal = useMemo(() => {
    const list = activeMonth?.incomes ?? [];
    if (list.length === 0) return activeMonth?.total_net_income ?? 0;
    return list.reduce((s, i) => s + i.amount, 0);
  }, [activeMonth]);

  const handleCreateMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createBudgetMonth({
      name: newName.trim(),
      start_year: newYear,
      start_month: newMonth,
      starting_balance: 0,
      total_net_income: newIncome,
      budget: newBudget,
    });
    setIsCreateOpen(false);
    setNewName("");
    await refetch();
  };

  const handleSaveMonth = async (
    updatedExpenses?: CategoryExpense[],
    updatedIncomes?: IncomeItem[],
  ) => {
    if (!activeMonth) return;
    const nextIncomes = updatedIncomes ?? activeMonth.incomes ?? [];
    const nextNetIncome =
      nextIncomes.length > 0
        ? nextIncomes.reduce((s, i) => s + i.amount, 0)
        : (editIncome ?? activeMonth.total_net_income);

    setSaving(true);
    try {
      await updateBudgetMonth(activeMonth.id, {
        starting_balance: editStartBal ?? activeMonth.starting_balance,
        total_net_income: nextNetIncome,
        budget: editBudget ?? activeMonth.budget,
        goal_fundamentals_pct: activeMonth.goal_fundamentals_pct,
        goal_fun_pct: activeMonth.goal_fun_pct,
        goal_future_pct: activeMonth.goal_future_pct,
        incomes: nextIncomes,
        expenses: updatedExpenses ?? activeMonth.expenses ?? [],
        accounts: activeMonth.accounts ?? [],
      });
      await refetch();
    } finally {
      setSaving(false);
    }
  };

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newIncAmt);
    const src = newIncSource.trim();
    if (!activeMonth || !src || Number.isNaN(amt) || amt <= 0) return;

    const current = activeMonth.incomes ?? [];
    const existingIdx = current.findIndex(
      (i) => i.source.toLowerCase() === src.toLowerCase(),
    );
    const next =
      existingIdx >= 0
        ? current.map((i, idx) =>
            idx === existingIdx ? { ...i, amount: i.amount + amt } : i,
          )
        : [...current, { source: src, amount: amt }];

    setNewIncSource("");
    setNewIncAmt("");
    await handleSaveMonth(undefined, next);
  };

  const handleRemoveIncome = async (index: number) => {
    if (!activeMonth) return;
    const next = (activeMonth.incomes ?? []).filter((_, idx) => idx !== index);
    await handleSaveMonth(undefined, next);
  };

  const handleAddCategoryExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newCatAmt);
    if (!activeMonth || !newCatName.trim() || Number.isNaN(amt) || amt <= 0)
      return;
    const next = [
      ...(activeMonth.expenses ?? []),
      { category: newCatName.trim(), bucket: newCatBucket, amount: amt },
    ];
    setNewCatName("");
    setNewCatAmt("");
    await handleSaveMonth(next);
  };

  const handleRemoveExpense = async (index: number) => {
    if (!activeMonth) return;
    const next = (activeMonth.expenses ?? []).filter((_, idx) => idx !== index);
    await handleSaveMonth(next);
  };

  const actions = (
    <>
      {months.length > 0 && (
        <select
          value={activeMonth?.id ?? ""}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setEditIncome(null);
            setEditBudget(null);
            setEditStartBal(null);
          }}
          className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-sm text-foreground"
        >
          {months.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        onClick={() => {
          const now = new Date();
          const startRef =
            now.getDate() < 15
              ? new Date(now.getFullYear(), now.getMonth() - 1, 15)
              : now;
          setNewYear(startRef.getFullYear());
          setNewMonth(startRef.getMonth() + 1);
          setIsCreateOpen(true);
        }}
        className="flex items-center gap-2 h-11 lg:h-9 px-3.5 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
      >
        <CalendarPlus className="size-4" />
        <span>New Nepali Month</span>
      </button>
    </>
  );

  return (
    <AppShell
      title="Nepali Monthly Workbook"
      subtitle={
        activeMonth
          ? `${activeMonth.name} • ${formatDateRange(activeMonth.start_date, activeMonth.end_date)}`
          : "Create a Nepali month (15th → 14th)"
      }
      actions={actions}
    >
      {isLoading ? (
        <div className="space-y-4">
          <div className="h-20 rounded-md bg-muted animate-pulse" />
          <div className="h-64 rounded-md bg-muted animate-pulse" />
        </div>
      ) : !activeMonth ? (
        <div className="py-12 space-y-3">
          <h2 className="text-base font-bold text-foreground">
            No Nepali months yet
          </h2>
          <p className="text-sm text-muted-foreground">
            Click &quot;New Nepali Month&quot; to start tracking 15th → 14th
            income and category expenses.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Income & Budget Inputs */}
          <section className="space-y-4 pb-6 border-b border-border">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Monthly Summary & Inputs
                </h2>
                <p className="text-xs text-muted-foreground">
                  Total spent this period:{" "}
                  <span className="font-mono tabular-nums font-medium text-foreground">
                    {formatNPR(totalExpense)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSaveMonth()}
                disabled={saving}
                className="flex items-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
              >
                <Save className="size-4" />
                <span>{saving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-muted-foreground mb-1">
                  Starting Balance (NPR)
                </label>
                <input
                  type="number"
                  value={editStartBal ?? activeMonth.starting_balance}
                  onChange={(e) => setEditStartBal(Number(e.target.value))}
                  className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">
                  Total Net Income (NPR)
                  {(activeMonth.incomes ?? []).length > 0 && " • Auto-summed"}
                </label>
                <input
                  type="number"
                  readOnly={(activeMonth.incomes ?? []).length > 0}
                  value={
                    (activeMonth.incomes ?? []).length > 0
                      ? computedIncomeTotal
                      : (editIncome ?? activeMonth.total_net_income)
                  }
                  onChange={(e) => setEditIncome(Number(e.target.value))}
                  className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">
                  Monthly Budget (NPR)
                </label>
                <input
                  type="number"
                  value={editBudget ?? activeMonth.budget}
                  onChange={(e) => setEditBudget(Number(e.target.value))}
                  className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                />
              </div>
            </div>
          </section>

          {/* Bucket Targets vs Spent */}
          <section className="space-y-4 pb-6 border-b border-border">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Bucket Targets ({activeMonth.goal_fundamentals_pct} /{" "}
                {activeMonth.goal_fun_pct} / {activeMonth.goal_future_pct})
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Configured in Settings • Target vs actual spent for{" "}
                {activeMonth.name}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {BUCKETS.map((bucket) => {
                const goalPct =
                  bucket === "Fundamentals"
                    ? activeMonth.goal_fundamentals_pct
                    : bucket === "Fun Bucket"
                      ? activeMonth.goal_fun_pct
                      : activeMonth.goal_future_pct;
                const budgetBase = editBudget ?? activeMonth.budget;
                const targetAmt = (budgetBase * goalPct) / 100;
                const spentAmt = (activeMonth.expenses ?? [])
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
                        {bucket} ({goalPct}%)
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

          {/* Income Sources */}
          <section className="space-y-4 pb-6 border-b border-border">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Income Sources ({activeMonth.name})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Total net income:{" "}
                  <span className="font-mono tabular-nums font-medium text-primary">
                    {formatNPR(computedIncomeTotal)}
                  </span>
                </p>
              </div>
            </div>

            <div className="space-y-2 max-w-2xl">
              <form
                onSubmit={handleAddIncome}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <input
                  type="text"
                  placeholder="Source (e.g. Salary, Shops)"
                  value={newIncSource}
                  onChange={(e) => setNewIncSource(e.target.value)}
                  className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Amount (NPR)"
                  value={newIncAmt}
                  onChange={(e) => setNewIncAmt(e.target.value)}
                  className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-1.5 h-11 lg:h-9 px-3 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  <Plus className="size-4" />
                  <span>Add Income</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {INCOME_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNewIncSource(preset)}
                    className="px-2.5 py-1 rounded-sm bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-80 transition cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {(activeMonth.incomes ?? []).length > 0 && (
              <div className="divide-y divide-border">
                {(activeMonth.incomes ?? []).map((inc, idx) => (
                  <div
                    key={`${inc.source}-${idx}`}
                    className="flex items-center justify-between min-h-12 py-2.5 gap-3"
                  >
                    <span className="text-sm font-medium text-foreground">
                      {inc.source}
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-mono tabular-nums font-medium text-primary">
                        {formatNPR(inc.amount)}
                      </span>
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

          {/* Category Expenses */}
          <section className="space-y-5">
            <h2 className="text-base font-bold text-foreground">
              Category Expenses ({activeMonth.name})
            </h2>

            <form
              onSubmit={handleAddCategoryExpense}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 max-w-3xl"
            >
              <input
                type="text"
                placeholder="Category (e.g. Groceries)"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
              />
              <select
                value={newCatBucket}
                onChange={(e) => setNewCatBucket(e.target.value)}
                className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
              >
                {BUCKETS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Amount"
                value={newCatAmt}
                onChange={(e) => setNewCatAmt(e.target.value)}
                className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-1.5 h-11 lg:h-9 px-3 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
              >
                <Plus className="size-4" />
                <span>Add Expense</span>
              </button>
            </form>

            {(activeMonth.expenses ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No category expenses recorded for this month.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {(activeMonth.expenses ?? []).map((exp, idx) => (
                  <div
                    key={`${exp.category}-${idx}`}
                    className="flex items-center justify-between min-h-12 py-2.5 gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {exp.category}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {exp.bucket}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-mono tabular-nums font-medium text-foreground">
                        {formatNPR(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveExpense(idx)}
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

      {/* Adaptive Create Month Dialog / Bottom Sheet */}
      <AnimatePresence>
        {isCreateOpen && (
          <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center lg:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsCreateOpen(false)}
              className="absolute inset-0 bg-black/30 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.18 }}
              className="relative w-full lg:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-xl lg:rounded-xl bg-popover text-popover-foreground border-t lg:border border-border shadow-lg p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pb-6"
            >
              <div className="lg:hidden h-1 w-9 rounded-full bg-muted-foreground/30 mx-auto mb-4" />
              <div className="flex items-start justify-between mb-5">
                <div>
                  <h2 className="text-lg font-bold">New Nepali Month</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Spans 15th of start month to 14th of next.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  aria-label="Close"
                  className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:bg-accent cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleCreateMonth} className="space-y-4">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Nepali Month Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Poush 2083"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">
                      Start Year (AD)
                    </label>
                    <input
                      type="number"
                      value={newYear}
                      onChange={(e) => setNewYear(Number(e.target.value))}
                      className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">
                      Start Month (15th)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={newMonth}
                      onChange={(e) => setNewMonth(Number(e.target.value))}
                      className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">
                      Net Income (NPR)
                    </label>
                    <input
                      type="number"
                      value={newIncome}
                      onChange={(e) => setNewIncome(Number(e.target.value))}
                      className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">
                      Budget (NPR)
                    </label>
                    <input
                      type="number"
                      value={newBudget}
                      onChange={(e) => setNewBudget(Number(e.target.value))}
                      className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full h-11 lg:h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                >
                  Create Month
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
