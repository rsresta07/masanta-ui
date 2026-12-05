"use client";

import { splitExpenses } from "../../lib/money";
import { useState, useMemo } from "react";
import Link from "next/link";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  History,
  Save,
  Plus,
  Trash2,
  ArrowUpRight,
} from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { SearchInput } from "../../components/SearchInput";
import { Pagination } from "../../components/Pagination";
import {
  errorMessage,
  getBudgetHistory,
  getXlsxPrediction,
  updateBudgetMonth,
  type BudgetMonth,
} from "../../api";
import { formatDateRange, formatNPR } from "../../lib/format";

const BUCKETS = ["Fundamentals", "Fun Bucket", "Future You"] as const;
const BUCKET_FILTERS = ["ALL", ...BUCKETS] as const;

interface HistoryMonth {
  id: string;
  isDbMonth: boolean;
  name: string;
  dateRange: string;
  startingBalance: number;
  income: number;
  budget: number;
  goalFundamentalsPct: number;
  goalFunPct: number;
  goalFuturePct: number;
  totalExpense: number;
  totalSaved: number;
  remaining: number;
  expenses: { category: string; bucket: string; amount: number }[];
  incomes: { source: string; amount: number }[];
  accounts: { account: string; amount: number; currency?: string }[];
}

export default function HistoryPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [bucketFilter, setBucketFilter] = useState<string>("ALL");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");

  const {
    data: historyData,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["budget-history", search, bucketFilter],
    queryFn: ({ pageParam = 1 }) =>
      getBudgetHistory({
        page: pageParam,
        limit: 10,
        search,
        bucket: bucketFilter,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.page + 1 : undefined,
    retry: false,
  });

  const { data: xlsxData } = useQuery({
    queryKey: ["xlsx-prediction"],
    queryFn: getXlsxPrediction,
    retry: false,
  });

  // Per-month draft edits
  const [draftInputs, setDraftInputs] = useState<
    Record<string, { startingBalance: number; income: number; budget: number }>
  >({});
  const [newExpDrafts, setNewExpDrafts] = useState<
    Record<string, { category: string; bucket: string; amount: string }>
  >({});

  const totalRecorded = historyData?.pages[0]?.total ?? 0;

  const months: HistoryMonth[] = useMemo(() => {
    const dbMonths: BudgetMonth[] =
      historyData?.pages.flatMap((p) => p.items) ?? [];
    if (dbMonths.length > 0 || search.trim() || bucketFilter !== "ALL") {
      return dbMonths.map((m) => {
        const expenses = m.expenses ?? [];
        const { spent: totalExpense, saved: totalSaved } = splitExpenses(expenses);
        return {
          id: m.id,
          isDbMonth: true,
          name: m.name,
          dateRange: formatDateRange(m.start_date, m.end_date),
          startingBalance: m.starting_balance,
          income: m.total_net_income,
          budget: m.budget,
          goalFundamentalsPct: m.goal_fundamentals_pct,
          goalFunPct: m.goal_fun_pct,
          goalFuturePct: m.goal_future_pct,
          totalExpense,
          totalSaved,
          remaining: m.starting_balance + m.total_net_income - totalExpense - totalSaved,
          expenses,
          incomes: m.incomes ?? [],
          accounts: m.accounts ?? [],
        };
      });
    }

    return (xlsxData?.workbook?.months ?? []).map((m, idx) => ({
      id: `${m.month}-${idx}`,
      isDbMonth: false,
      name: m.month,
      dateRange: "",
      startingBalance: m.starting_balance,
      income: m.total_net_income,
      budget: m.budget,
      goalFundamentalsPct: 40,
      goalFunPct: 40,
      goalFuturePct: 20,
      ...(() => {
        const { spent, saved } = splitExpenses(m.expenses ?? []);
        return { totalExpense: spent, totalSaved: saved };
      })(),
      remaining: m.starting_balance + m.total_net_income - splitExpenses(m.expenses ?? []).spent - splitExpenses(m.expenses ?? []).saved,
      expenses: m.expenses ?? [],
      incomes: [],
      accounts: m.accounts ?? [],
    }));
  }, [historyData, xlsxData, search, bucketFilter]);

  const filteredMonths = useMemo(() => {
    if (bucketFilter === "ALL" && !search.trim()) return months;
    const q = search.trim().toLowerCase();
    return months.map((m) => ({
      ...m,
      expenses: m.expenses.filter((e) => {
        const matchesBucket =
          bucketFilter === "ALL" || e.bucket === bucketFilter;
        const matchesQuery =
          !q ||
          m.name.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.bucket.toLowerCase().includes(q);
        return matchesBucket && matchesQuery;
      }),
    }));
  }, [months, search, bucketFilter]);

  const { totalIncome, totalExpense, totalSaved } = useMemo(
    () =>
      months.reduce(
        (acc, m) => ({
          totalIncome: acc.totalIncome + m.income,
          totalExpense: acc.totalExpense + m.totalExpense,
          totalSaved: acc.totalSaved + m.totalSaved,
        }),
        { totalIncome: 0, totalExpense: 0, totalSaved: 0 },
      ),
    [months],
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const persistMonth = async (
    month: HistoryMonth,
    nextExpenses?: { category: string; bucket: string; amount: number }[],
  ) => {
    if (!month.isDbMonth) return;
    const draft = draftInputs[month.id];
    setSavingId(month.id);
    setSaveError("");
    try {
      await updateBudgetMonth(month.id, {
        starting_balance: draft?.startingBalance ?? month.startingBalance,
        total_net_income: draft?.income ?? month.income,
        budget: draft?.budget ?? month.budget,
        goal_fundamentals_pct: month.goalFundamentalsPct,
        goal_fun_pct: month.goalFunPct,
        goal_future_pct: month.goalFuturePct,
        incomes: month.incomes,
        expenses: nextExpenses ?? month.expenses,
        accounts: month.accounts,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["budget-history"] }),
        queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
        queryClient.invalidateQueries({ queryKey: ["xlsx-prediction"] }),
      ]);
    } catch (e) {
      setSaveError(errorMessage(e, "Could not save. Your change was not applied."));
    } finally {
      setSavingId(null);
    }
  };

  const handleAddExpense = async (e: React.FormEvent, month: HistoryMonth) => {
    e.preventDefault();
    const draft = newExpDrafts[month.id] ?? {
      category: "",
      bucket: "Fundamentals",
      amount: "",
    };
    const amt = parseFloat(draft.amount);
    if (!draft.category.trim() || Number.isNaN(amt) || amt <= 0) return;

    const next = [
      ...month.expenses,
      { category: draft.category.trim(), bucket: draft.bucket, amount: amt },
    ];
    setNewExpDrafts((prev) => ({
      ...prev,
      [month.id]: { category: "", bucket: draft.bucket, amount: "" },
    }));
    await persistMonth(month, next);
  };

  const handleRemoveExpense = async (month: HistoryMonth, index: number) => {
    const next = month.expenses.filter((_, i) => i !== index);
    await persistMonth(month, next);
  };

  return (
    <AppShell
      title="Monthly History"
      subtitle="All past Nepali months and their editable expense records"
    >
      <div className="space-y-8">
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}
        {/* Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-6 pb-6 border-b border-border">
          <div>
            <p className="text-xs text-muted-foreground">Months Recorded</p>
            <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
              {totalRecorded || months.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Income</p>
            <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-primary mt-1">
              {formatNPR(totalIncome)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Spending</p>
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
            <p className="text-xs text-muted-foreground">Left over</p>
            <p
              className={`text-xl lg:text-2xl font-mono tabular-nums font-bold mt-1 ${
                totalIncome - totalExpense - totalSaved >= 0
                  ? "text-primary"
                  : "text-destructive"
              }`}
            >
              {formatNPR(totalIncome - totalExpense - totalSaved)}
            </p>
          </div>
        </section>

        {/* Search & Bucket Filter */}
        <section className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search month or expense category..."
          />
          <select
            value={bucketFilter}
            onChange={(e) => setBucketFilter(e.target.value)}
            className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
          >
            {BUCKET_FILTERS.map((b) => (
              <option key={b} value={b}>
                {b === "ALL" ? "All Buckets" : b}
              </option>
            ))}
          </select>
        </section>

        {/* Months & Expense Records */}
        {isLoading ? (
          <div className="space-y-4">
            <div className="h-24 rounded-md bg-muted animate-pulse" />
            <div className="h-24 rounded-md bg-muted animate-pulse" />
          </div>
        ) : filteredMonths.length === 0 ? (
          <div className="py-10 space-y-2">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <History className="size-4" />
              <span>No matching monthly history found.</span>
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredMonths.map((month) => {
              const isExpanded = !!expandedIds[month.id];
              const draft = draftInputs[month.id] ?? {
                startingBalance: month.startingBalance,
                income: month.income,
                budget: month.budget,
              };
              const newExp = newExpDrafts[month.id] ?? {
                category: "",
                bucket: "Fundamentals",
                amount: "",
              };

              return (
                <section
                  key={month.id}
                  className="space-y-4 pb-6 border-b border-border last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(month.id)}
                    className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="size-4 text-muted-foreground shrink-0" />
                      ) : (
                        <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                          {month.name}
                        </h2>
                        {month.dateRange && (
                          <p className="text-xs text-muted-foreground font-mono tabular-nums">
                            {month.dateRange}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 lg:gap-6 text-xs pl-6 lg:pl-0">
                      <div>
                        <p className="text-muted-foreground">Income</p>
                        <p className="font-mono tabular-nums font-medium text-primary">
                          {formatNPR(month.income)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Budget</p>
                        <p className="font-mono tabular-nums font-medium text-foreground">
                          {formatNPR(month.budget)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Spent</p>
                        <p className="font-mono tabular-nums font-bold text-foreground">
                          {formatNPR(month.totalExpense)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Saved</p>
                        <p className="font-mono tabular-nums font-medium text-primary">
                          {formatNPR(month.totalSaved)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Left</p>
                        <p
                          className={`font-mono tabular-nums font-bold ${
                            month.remaining >= 0
                              ? "text-primary"
                              : "text-destructive"
                          }`}
                        >
                          {formatNPR(month.remaining)}
                        </p>
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="pl-6 space-y-5 pt-2">
                      {/* Edit Month Summary Inputs */}
                      {month.isDbMonth && (
                        <div className="space-y-3 pb-4 border-b border-border">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-muted-foreground">
                              Edit {month.name} figures
                            </span>
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/workbook?month=${encodeURIComponent(month.id)}`}
                                className="flex items-center gap-1 h-8 px-2.5 rounded-md bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-90 transition"
                              >
                                <span>Open in Workbook</span>
                                <ArrowUpRight className="size-3.5" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => persistMonth(month)}
                                disabled={savingId === month.id}
                                className="flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                              >
                                <Save className="size-3.5" />
                                <span>
                                  {savingId === month.id ? "Saving..." : "Save"}
                                </span>
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] text-muted-foreground mb-1">
                                Starting Balance (NPR)
                              </label>
                              <input
                                type="number"
                                value={draft.startingBalance}
                                onChange={(e) =>
                                  setDraftInputs((prev) => ({
                                    ...prev,
                                    [month.id]: {
                                      ...draft,
                                      startingBalance: Number(e.target.value),
                                    },
                                  }))
                                }
                                className="w-full h-10 lg:h-8 px-2.5 rounded-md bg-background border border-input text-sm font-mono tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-muted-foreground mb-1">
                                Income (NPR)
                              </label>
                              <input
                                type="number"
                                value={draft.income}
                                onChange={(e) =>
                                  setDraftInputs((prev) => ({
                                    ...prev,
                                    [month.id]: {
                                      ...draft,
                                      income: Number(e.target.value),
                                    },
                                  }))
                                }
                                className="w-full h-10 lg:h-8 px-2.5 rounded-md bg-background border border-input text-sm font-mono tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-muted-foreground mb-1">
                                Budget (NPR)
                              </label>
                              <input
                                type="number"
                                value={draft.budget}
                                onChange={(e) =>
                                  setDraftInputs((prev) => ({
                                    ...prev,
                                    [month.id]: {
                                      ...draft,
                                      budget: Number(e.target.value),
                                    },
                                  }))
                                }
                                className="w-full h-10 lg:h-8 px-2.5 rounded-md bg-background border border-input text-sm font-mono tabular-nums"
                              />
                            </div>
                          </div>

                          {/* Add Expense to Past Month */}
                          <form
                            onSubmit={(e) => handleAddExpense(e, month)}
                            className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2"
                          >
                            <input
                              type="text"
                              placeholder="Add category (e.g. Rent)"
                              value={newExp.category}
                              onChange={(e) =>
                                setNewExpDrafts((prev) => ({
                                  ...prev,
                                  [month.id]: {
                                    ...newExp,
                                    category: e.target.value,
                                  },
                                }))
                              }
                              className="h-10 lg:h-8 px-2.5 rounded-md bg-background border border-input text-sm"
                            />
                            <select
                              value={newExp.bucket}
                              onChange={(e) =>
                                setNewExpDrafts((prev) => ({
                                  ...prev,
                                  [month.id]: {
                                    ...newExp,
                                    bucket: e.target.value,
                                  },
                                }))
                              }
                              className="h-10 lg:h-8 px-2.5 rounded-md bg-background border border-input text-sm"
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
                              value={newExp.amount}
                              onChange={(e) =>
                                setNewExpDrafts((prev) => ({
                                  ...prev,
                                  [month.id]: {
                                    ...newExp,
                                    amount: e.target.value,
                                  },
                                }))
                              }
                              className="h-10 lg:h-8 px-2.5 rounded-md bg-background border border-input text-sm font-mono tabular-nums"
                            />
                            <button
                              type="submit"
                              disabled={savingId === month.id}
                              className="flex items-center justify-center gap-1 h-10 lg:h-8 px-3 rounded-md bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                            >
                              <Plus className="size-3.5" />
                              <span>Add Expense</span>
                            </button>
                          </form>
                        </div>
                      )}

                      {/* Expense List */}
                      {month.expenses.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-2">
                          No category expenses recorded for this month.
                        </p>
                      ) : (
                        <div className="divide-y divide-border">
                          {month.expenses.map((exp, idx) => (
                            <div
                              key={`${month.id}-${exp.category}-${idx}`}
                              className="flex items-center justify-between py-2.5 text-sm gap-3"
                            >
                              <div className="min-w-0">
                                <span className="font-medium text-foreground">
                                  {exp.category}
                                </span>
                                <span className="ml-2 text-xs text-muted-foreground">
                                  {exp.bucket}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono tabular-nums font-medium text-foreground">
                                  {formatNPR(exp.amount)}
                                </span>
                                {month.isDbMonth && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveExpense(month, idx)
                                    }
                                    aria-label={`Remove ${exp.category}`}
                                    className="flex items-center justify-center min-h-8 min-w-8 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })}

            <Pagination
              mode="infinite"
              hasMore={!!hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
              onLoadMore={() => fetchNextPage()}
              loadedCount={months.length}
              totalCount={totalRecorded || months.length}
              itemLabel="months"
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
