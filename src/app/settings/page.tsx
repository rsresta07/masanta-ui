"use client";

import { Tabs } from "../../components/Tabs";
import { Card } from "../../components/Card";
import { AppearanceAccount } from "../../components/settings/AppearanceAccount";
import { AutoBackup } from "../../components/settings/AutoBackup";
import { Household } from "../../components/settings/Household";
import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Gauge,
  Landmark,
  PieChart,
  Plus,
  Repeat,
  Save,
  Trash2,
} from "lucide-react";
import { bucketLabel } from "../../lib/buckets";
import { AppShell } from "../../components/AppShell";
import {
  createRecurringItem,
  deleteAllowance,
  deleteRecurringItem,
  downloadExport,
  errorMessage,
  getAllowances,
  getBudgetWorkspace,
  getRates,
  getWorkbookBucketCategories,
  getRecurringItems,
  restoreBackup,
  setAllowance,
  type RecurringFrequency,
  pickCurrentMonth,
  updateBudgetMonth,
  type BudgetMonth,
} from "../../api";
import { Pagination } from "../../components/Pagination";
import { useDebounced, useInfiniteList } from "../../lib/useInfiniteList";
import { askConfirm } from "../../lib/confirm";
import { currencyOptions, formatMoney, normaliseCurrency, toNPR, totalInNPR } from "../../lib/currency";
import {
  disableNotifications,
  enableNotifications,
  notificationsEnabled,
  notificationsSupported,
  reminderEnabled,
  setReminderEnabled,
  type ReminderKind,
} from "../../lib/notify";
import {
  formatDateRange,
  formatNPR,
  formatShortDate,
  parseAmount,
} from "../../lib/format";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const BS_MONTHS = ["Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"];
const FREQ_LABEL: Record<RecurringFrequency, string> = {
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Every 3 months",
  yearly: "Yearly",
};
type Tab = "general" | "accounts" | "recurring" | "limits" | "data";
const TABS: { key: Tab; label: string }[] = [
  { key: "general", label: "General" },
  { key: "accounts", label: "Accounts" },
  { key: "recurring", label: "Bills & income" },
  { key: "limits", label: "Limits" },
  { key: "data", label: "Data" },
];

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });

  const months = useMemo(() => data?.months ?? [], [data]);
  const rates = useMemo(() => data?.rates ?? { NPR: 1 }, [data]);
  const currencies = useMemo(() => currencyOptions(rates), [rates]);
  const { data: rateInfo, refetch: refetchRates, isFetching: ratesFetching } = useQuery({
    queryKey: ["rates"],
    queryFn: () => getRates(false),
    retry: false,
  });
  const [selectedId, setSelectedId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    if (typeof window === "undefined") return "general";
    const tab = new URLSearchParams(window.location.search).get("tab");
    return tab === "accounts" || tab === "recurring" || tab === "limits" || tab === "data"
      ? tab
      : "general";
  });
  const activeMonth: BudgetMonth | undefined =
    months.find((m) => m.id === selectedId) ?? pickCurrentMonth(months);

  // Bucket split drafts
  const [fundPct, setFundPct] = useState<number | null>(null);
  const [funPct, setFunPct] = useState<number | null>(null);
  const [futurePct, setFuturePct] = useState<number | null>(null);
  const [bucketStatus, setBucketStatus] = useState<string>("");

  // Accounts drafts
  const [accountEdits, setAccountEdits] = useState<Record<string, number>>({});
  const [newAccKind, setNewAccKind] = useState<"Bank" | "Wallet" | "Cash">(
    "Bank",
  );
  const [newAccName, setNewAccName] = useState("");
  const [newAccAmt, setNewAccAmt] = useState("");
  const [newAccCurrency, setNewAccCurrency] = useState("NPR");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Recurring items
  const {
    items: recurring,
    total: recurringTotal,
    summary: recurringSummary,
    hasMore: recurringHasMore,
    isFetchingMore: recurringFetchingMore,
    fetchMore: fetchMoreRecurring,
  } = useInfiniteList(["recurring"], getRecurringItems);
  const [recKind, setRecKind] = useState<"expense" | "income">("expense");
  const [recName, setRecName] = useState("");
  const [recBucket, setRecBucket] = useState("Fundamentals");
  const [recAmt, setRecAmt] = useState("");
  const [recFreq, setRecFreq] = useState<RecurringFrequency>("monthly");
  const [recDay, setRecDay] = useState(1);
  const [recMonth, setRecMonth] = useState(1);
  const handleAddRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(recAmt);
    if (!recName.trim() || !(amount > 0)) {
      setError("Enter a name and an amount greater than zero.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await createRecurringItem({
        kind: recKind,
        name: recName.trim(),
        bucket: recKind === "expense" ? recBucket : undefined,
        amount,
        frequency: recFreq,
        due_day: recFreq === "weekly" ? recDay % 7 : Math.max(1, recDay),
        due_month: recFreq === "quarterly" || recFreq === "yearly" ? recMonth : 0,
      });
      setRecName("");
      setRecAmt("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["recurring"] }),
        queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
      ]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  const handleDeleteRecurring = async (id: string) => {
    try {
      await deleteRecurringItem(id);
      await queryClient.invalidateQueries({ queryKey: ["recurring"] });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  // Category limits
  const {
    items: allowances,
    total: allowancesTotal,
    hasMore: allowancesHasMore,
    isFetchingMore: allowancesFetchingMore,
    fetchMore: fetchMoreAllowances,
  } = useInfiniteList(["allowances"], getAllowances);
  const [limCategory, setLimCategory] = useState("");
  // Saved categories from your budget months, narrowed by what you type.
  const debouncedLimCategory = useDebounced(limCategory.trim());
  const { data: savedCategories } = useQuery({
    queryKey: ["bucket-categories", "suggest", debouncedLimCategory],
    queryFn: () => getWorkbookBucketCategories({ page: 1, limit: 20, search: debouncedLimCategory }),
    enabled: activeTab === "limits",
    retry: false,
  });
  const categorySuggestions = useMemo(() => {
    const seen = new Set<string>();
    return (savedCategories?.items ?? []).filter((c) => {
      const key = c.category.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [savedCategories]);
  const [limAmount, setLimAmount] = useState("");
  const [limRollover, setLimRollover] = useState(false);
  const handleSaveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(limAmount);
    if (!limCategory.trim() || !(amount >= 0) || limAmount.trim() === "") {
      setError("Enter a category and a monthly limit.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await setAllowance({ category: limCategory.trim(), amount, rollover: limRollover });
      setLimCategory("");
      setLimAmount("");
      setLimRollover(false);
      await queryClient.invalidateQueries({ queryKey: ["allowances"] });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  const handleDeleteLimit = async (category: string) => {
    try {
      await deleteAllowance(category);
      await queryClient.invalidateQueries({ queryKey: ["allowances"] });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  // Restore from a JSON backup
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const [restoreMsg, setRestoreMsg] = useState("");
  const [restoring, setRestoring] = useState(false);
  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (
      restoreMode === "replace" &&
      !(await askConfirm("Replace everything with the backup?", {
        detail: "Your current months, goals, rules, debts and tags are removed first.",
        action: "Replace",
      }))
    ) {
      return;
    }
    setRestoring(true);
    setError("");
    setRestoreMsg("");
    try {
      const r = await restoreBackup(file, restoreMode);
      setRestoreMsg(
        `Restored ${r.months} months, ${r.savings} goals, ${r.recurring} recurring rules, ${r.debts} debts, ${r.tags} tags and ${r.transactions} transactions.` +
          (r.skipped ? ` ${r.skipped} items were skipped (already there or invalid).` : ""),
      );
      await queryClient.invalidateQueries();
    } catch (err) {
      setError(errorMessage(err, "Could not restore the backup."));
    } finally {
      setRestoring(false);
    }
  };

  // Browser notifications for budget warnings
  const [reminders, setReminders] = useState<Record<ReminderKind, boolean>>(() => ({
    bills: reminderEnabled("bills"),
    idle: reminderEnabled("idle"),
    summary: reminderEnabled("summary"),
  }));
  const toggleReminder = (kind: ReminderKind) => {
    const next = !reminders[kind];
    setReminderEnabled(kind, next);
    setReminders((r) => ({ ...r, [kind]: next }));
  };
  const [notifyOn, setNotifyOn] = useState<boolean>(() => notificationsEnabled());
  const handleToggleNotify = async () => {
    setError("");
    if (notifyOn) {
      disableNotifications();
      setNotifyOn(false);
      return;
    }
    const on = await enableNotifications();
    setNotifyOn(on);
    if (!on) setError("Notifications are blocked. Allow them for this site in your browser settings.");
  };

  // Data export
  const [exporting, setExporting] = useState<"json" | "csv" | null>(null);
  const handleExport = async (format: "json" | "csv") => {
    setExporting(format);
    setError("");
    try {
      await downloadExport(format);
    } catch (err) {
      setError(errorMessage(err, "Could not download your data."));
    } finally {
      setExporting(null);
    }
  };

  const curFund = fundPct ?? activeMonth?.goal_fundamentals_pct ?? 40;
  const curFun = funPct ?? activeMonth?.goal_fun_pct ?? 40;
  const curFuture = futurePct ?? activeMonth?.goal_future_pct ?? 20;
  const totalPct = Math.round((curFund + curFun + curFuture) * 100) / 100;

  const accountTotals = useMemo(
    () =>
      totalInNPR(
        (activeMonth?.accounts ?? []).map((a) => ({
          amount: accountEdits[a.account] ?? a.amount,
          currency: a.currency,
        })),
        rates,
      ),
    [activeMonth, accountEdits, rates],
  );
  const totalAccounts = accountTotals.total;

  const handleSaveBuckets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMonth || totalPct !== 100) return;
    setSaving(true);
    setError("");
    setBucketStatus("");
    try {
      await updateBudgetMonth(activeMonth.id, {
        starting_balance: activeMonth.starting_balance,
        total_net_income: activeMonth.total_net_income,
        budget: activeMonth.budget,
        goal_fundamentals_pct: curFund,
        goal_fun_pct: curFun,
        goal_future_pct: curFuture,
        incomes: activeMonth.incomes ?? [],
        expenses: activeMonth.expenses ?? [],
        accounts: activeMonth.accounts ?? [],
      });
      setFundPct(null);
      setFunPct(null);
      setFuturePct(null);
      setBucketStatus("Saved.");
      await Promise.all([
        refetch(),
      ]);
    } catch (e) {
      setError(errorMessage(e, "Could not save. Your change was not applied."));
    } finally {
      setSaving(false);
    }
  };

  const saveAccounts = async (
    nextAccounts: { account: string; amount: number; currency?: string }[],
  ) => {
    if (!activeMonth) return;
    setSaving(true);
    setError("");
    try {
      await updateBudgetMonth(activeMonth.id, {
        starting_balance: activeMonth.starting_balance,
        total_net_income: activeMonth.total_net_income,
        budget: activeMonth.budget,
        goal_fundamentals_pct: activeMonth.goal_fundamentals_pct,
        goal_fun_pct: activeMonth.goal_fun_pct,
        goal_future_pct: activeMonth.goal_future_pct,
        incomes: activeMonth.incomes ?? [],
        expenses: activeMonth.expenses ?? [],
        accounts: nextAccounts,
      });
      setAccountEdits({});
      await refetch();
    } catch (e) {
      setError(errorMessage(e, "Could not save. Your change was not applied."));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAccountEdits = async () => {
    if (!activeMonth) return;
    const merged = (activeMonth.accounts ?? []).map((a) => ({
      account: a.account,
      amount: accountEdits[a.account] ?? a.amount,
      currency: a.currency,
    }));
    await saveAccounts(merged);
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newAccAmt) || 0;
    const trimmed = newAccName.trim();
    if (!activeMonth || !trimmed) return;

    const label =
      newAccKind === "Cash" ||
      trimmed.toLowerCase().includes(newAccKind.toLowerCase())
        ? trimmed
        : `${trimmed} (${newAccKind})`;

    const current = (activeMonth.accounts ?? []).map((a) => ({
      account: a.account,
      amount: accountEdits[a.account] ?? a.amount,
      currency: a.currency,
    }));
    const existingIdx = current.findIndex(
      (a) => a.account.toLowerCase() === label.toLowerCase(),
    );
    const next =
      existingIdx >= 0
        ? current.map((a, i) => (i === existingIdx ? { ...a, amount: amt, currency: newAccCurrency } : a))
        : [...current, { account: label, amount: amt, currency: newAccCurrency }];

    setNewAccName("");
    setNewAccAmt("");
    setNewAccCurrency("NPR");
    await saveAccounts(next);
  };

  const handleRemoveAccount = async (accountName: string) => {
    if (!activeMonth) return;
    const next = (activeMonth.accounts ?? [])
      .filter((a) => a.account !== accountName)
      .map((a) => ({
        account: a.account,
        amount: accountEdits[a.account] ?? a.amount,
        currency: a.currency,
      }));
    await saveAccounts(next);
  };

  // Relabels an account's currency; the number stays as typed (it is not converted).
  const handleChangeCurrency = async (accountName: string, currency: string) => {
    if (!activeMonth) return;
    const next = (activeMonth.accounts ?? []).map((a) => ({
      account: a.account,
      amount: accountEdits[a.account] ?? a.amount,
      currency: a.account === accountName ? currency : a.currency,
    }));
    await saveAccounts(next);
  };

  const actions = (
    <>
      {months.length > 0 && (
        <select
          value={activeMonth?.id ?? ""}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setFundPct(null);
            setFunPct(null);
            setFuturePct(null);
            setBucketStatus("");
            setAccountEdits({});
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
      {activeTab === "accounts" && Object.keys(accountEdits).length > 0 && (
        <button
          type="button"
          onClick={handleSaveAccountEdits}
          disabled={saving}
          className="flex items-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
        >
          <Save className="size-4" />
          <span>{saving ? "Saving..." : "Save Balances"}</span>
        </button>
      )}
    </>
  );

  return (
    <AppShell
      title="Settings"
      subtitle={
        activeMonth
          ? `${activeMonth.name} • ${formatDateRange(activeMonth.start_date, activeMonth.end_date)}`
          : "Your split, accounts, bills and limits"
      }
      actions={actions}
    >
      <div className="mb-4">
        <AppearanceAccount />
      </div>
      {isLoading ? (
        <div className="space-y-4">
          <div className="h-24 rounded-md bg-muted animate-pulse" />
          <div className="h-48 rounded-md bg-muted animate-pulse" />
        </div>
      ) : !activeMonth ? (
        <p className="text-sm text-muted-foreground py-8">
          No months yet. Reload the page and your current Nepali month will be
          created automatically.
        </p>
      ) : (
        <div className="space-y-4">
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {/* Settings Tabs */}
          <Tabs label="Settings" tabs={TABS} value={activeTab} onChange={setActiveTab} />

          {activeTab === "recurring" ? (
            <div className="space-y-4">
              <Card className="space-y-3">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Repeat className="size-4 text-primary" />
                  <span>Rent, salary &amp; subscriptions</span>
                </h2>
                <p className="text-xs text-muted-foreground">
                  Added automatically to each Nepali month they fall due in, and
                  once to the current month when you save them here.
                </p>
                <form
                  onSubmit={handleAddRecurring}
                  className="flex flex-wrap gap-3 max-w-3xl"
                >
                  <select
                    aria-label="Type"
                    value={recKind}
                    onChange={(e) => setRecKind(e.target.value as "expense" | "income")}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                  <input
                    type="text"
                    placeholder={recKind === "income" ? "e.g. Salary" : "e.g. Rent, Netflix"}
                    value={recName}
                    onChange={(e) => setRecName(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm flex-1 min-w-40"
                  />
                  {recKind === "expense" && (
                    <select
                      aria-label="Type of spending"
                      value={recBucket}
                      onChange={(e) => setRecBucket(e.target.value)}
                      className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                    >
                      <option value="Fundamentals">Needs</option>
                      <option value="Fun Bucket">Wants</option>
                      <option value="Future You">Savings</option>
                    </select>
                  )}
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Amount (NPR)"
                    value={recAmt}
                    onChange={(e) => setRecAmt(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums w-36"
                  />
                  <select
                    aria-label="How often"
                    value={recFreq}
                    onChange={(e) => setRecFreq(e.target.value as RecurringFrequency)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                  >
                    {(Object.keys(FREQ_LABEL) as RecurringFrequency[]).map((f) => (
                      <option key={f} value={f}>
                        {FREQ_LABEL[f]}
                      </option>
                    ))}
                  </select>
                  {recFreq === "weekly" ? (
                    <select
                      aria-label="Weekday"
                      value={recDay % 7}
                      onChange={(e) => setRecDay(Number(e.target.value))}
                      className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                    >
                      {WEEKDAYS.map((d, i) => (
                        <option key={d} value={i}>
                          {d}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <>
                      {(recFreq === "quarterly" || recFreq === "yearly") && (
                        <select
                          aria-label="Month"
                          value={recMonth}
                          onChange={(e) => setRecMonth(Number(e.target.value))}
                          className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                        >
                          {BS_MONTHS.map((m, i) => (
                            <option key={m} value={i + 1}>
                              {recFreq === "quarterly" ? `From ${m}` : m}
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="number"
                        min={1}
                        max={32}
                        aria-label="Day of month"
                        title="Day of the Nepali month"
                        value={recDay}
                        onChange={(e) => setRecDay(Number(e.target.value))}
                        className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums w-20"
                      />
                    </>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center justify-center gap-1.5 h-11 lg:h-9 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="size-4" />
                    <span>Add</span>
                  </button>
                </form>
              </Card>

              {recurringTotal === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nothing recurring yet.
                </p>
              ) : (
                <Card className="space-y-4">
                  <div className="flex flex-wrap gap-x-8 gap-y-2">
                    <p className="text-xs text-muted-foreground">
                      Subscriptions &amp; bills per month
                      <span className="block text-xl font-mono tabular-nums font-bold text-foreground">
                        {formatNPR(recurringSummary?.monthly_expense ?? 0)}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Per year
                      <span className="block text-xl font-mono tabular-nums font-bold text-foreground">
                        {formatNPR(recurringSummary?.yearly_expense ?? 0)}
                      </span>
                    </p>
                  </div>
                  <div className="divide-y divide-border">
                    {recurring.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between min-h-14 py-2 gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {r.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {r.kind === "income" ? "Income" : bucketLabel(r.bucket)} ·{" "}
                              {FREQ_LABEL[r.frequency] ?? "Monthly"}
                              {r.next_due && (
                                <>
                                  {" · next "}
                                  <span className="tabular-nums">
                                    {formatShortDate(r.next_due)}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`text-sm font-mono tabular-nums font-medium ${r.kind === "income" ? "text-primary" : "text-foreground"}`}
                            >
                              {formatNPR(r.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteRecurring(r.id)}
                              aria-label={`Remove ${r.name}`}
                              className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </div>
                    ))}
                  </div>
                  <Pagination
                    mode="infinite"
                    hasMore={recurringHasMore}
                    isFetchingNextPage={recurringFetchingMore}
                    onLoadMore={fetchMoreRecurring}
                    loadedCount={recurring.length}
                    totalCount={recurringTotal}
                    itemLabel="rules"
                  />
                </Card>
              )}
            </div>
          ) : activeTab === "limits" ? (
            <div className="space-y-4">
              <Card className="space-y-3">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Gauge className="size-4 text-primary" />
                  <span>Category limits</span>
                </h2>
                <p className="text-sm text-muted-foreground max-w-2xl">
                  Cap how much you spend on one category each month, for example
                  Food at NPR 8,000. The list below shows how much of each cap
                  you have used, and you get a warning at 80% and 100%.
                </p>
                <p className="text-sm text-muted-foreground max-w-2xl">
                  <span className="font-medium text-foreground">Roll over unspent</span>{" "}
                  decides what happens to money you do not spend. On: it is
                  added to next month&apos;s cap, which suits irregular costs
                  like clothing or repairs. Off: the cap starts fresh every
                  month, which suits things like groceries.
                </p>
                <form onSubmit={handleSaveLimit} className="flex flex-wrap gap-3 max-w-3xl items-center">
                  <input
                    type="text"
                    placeholder="Category, e.g. Food"
                    aria-label="Category"
                    value={limCategory}
                    onChange={(e) => setLimCategory(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm flex-1 min-w-40"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Monthly limit (NPR)"
                    value={limAmount}
                    onChange={(e) => setLimAmount(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums w-44"
                  />
                  <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={limRollover}
                      onChange={(e) => setLimRollover(e.target.checked)}
                      className="size-4 accent-primary"
                    />
                    Roll over unspent
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center justify-center gap-1.5 h-11 lg:h-9 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                  >
                    <Save className="size-4" />
                    <span>Save</span>
                  </button>
                </form>
                <div className="space-y-1.5 max-w-3xl">
                  <p className="text-xs text-muted-foreground">
                    {categorySuggestions.length > 0
                      ? "Your saved categories. Tap one to use it:"
                      : debouncedLimCategory
                        ? "No saved category matches. Saving will use the name you typed."
                        : "You have no saved categories yet. Type a name."}
                  </p>
                  {categorySuggestions.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {categorySuggestions.map((c) => {
                        const hasLimit = allowances.some(
                          (a) => a.category.toLowerCase() === c.category.toLowerCase(),
                        );
                        return (
                          <button
                            key={c.category}
                            type="button"
                            onClick={() => setLimCategory(c.category)}
                            aria-pressed={limCategory.trim().toLowerCase() === c.category.toLowerCase()}
                            className={`h-9 px-3 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                              limCategory.trim().toLowerCase() === c.category.toLowerCase()
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-secondary-foreground hover:bg-accent"
                            }`}
                          >
                            {c.category}
                            {hasLimit && <span className="ml-1.5 text-xs opacity-70">has limit</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Card>
              {allowancesTotal === 0 ? (
                <p className="text-sm text-muted-foreground">No limits set yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {allowances.map((a) => {
                    const pct = a.available > 0 ? Math.min(100, (a.spent / a.available) * 100) : a.spent > 0 ? 100 : 0;
                    return (
                      <div key={a.category} className="py-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-medium text-foreground truncate">
                            {a.category}
                            {a.rollover && (
                              <span className="ml-2 text-xs font-normal text-muted-foreground">
                                rolls over
                              </span>
                            )}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleDeleteLimit(a.category)}
                            aria-label={`Remove limit for ${a.category}`}
                            className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${a.remaining < 0 ? "bg-destructive" : "bg-primary"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-xs font-mono tabular-nums text-muted-foreground">
                          {formatNPR(a.spent)} of {formatNPR(a.available)}
                          {a.carry_in > 0 && ` (incl. ${formatNPR(a.carry_in)} carried)`}
                          {" · "}
                          <span className={a.remaining < 0 ? "text-destructive" : "text-foreground"}>
                            {a.remaining < 0
                              ? `${formatNPR(-a.remaining)} over`
                              : `${formatNPR(a.remaining)} left`}
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
              {allowancesTotal > 0 && (
                <Pagination
                  mode="infinite"
                  hasMore={allowancesHasMore}
                  isFetchingNextPage={allowancesFetchingMore}
                  onLoadMore={fetchMoreAllowances}
                  loadedCount={allowances.length}
                  totalCount={allowancesTotal}
                  itemLabel="limits"
                />
              )}
            </div>
          ) : activeTab === "data" ? (
            <Card className="space-y-4">
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <Download className="size-4 text-primary" />
                <span>Your data</span>
              </h2>
              <p className="text-sm text-muted-foreground">
                Everything you have entered is yours to keep. The backup holds
                every month, income, expense, account balance, savings goal,
                recurring rule, limit and transaction.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExport("json")}
                  className="flex items-center gap-2 h-11 lg:h-9 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  <Download className="size-4" />
                  <span>{exporting === "json" ? "Preparing..." : "Full backup (JSON)"}</span>
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExport("csv")}
                  className="flex items-center gap-2 h-11 lg:h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  <Download className="size-4" />
                  <span>{exporting === "csv" ? "Preparing..." : "Spreadsheet (CSV)"}</span>
                </button>
              </div>
              <div className="pt-6 mt-2 border-t border-border space-y-3">
                <h3 className="text-base font-bold text-foreground">Restore a backup</h3>
                <p className="text-sm text-muted-foreground">
                  Load a JSON backup downloaded above. Adding only fills in what is missing and never
                  overwrites an existing month. Replacing clears this account first.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label="Restore mode"
                    value={restoreMode}
                    onChange={(e) => setRestoreMode(e.target.value as "merge" | "replace")}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                  >
                    <option value="merge">Add what is missing</option>
                    <option value="replace">Replace everything</option>
                  </select>
                  <label
                    className={`flex items-center h-11 lg:h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer ${restoring ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    {restoring ? "Restoring..." : "Choose backup file"}
                    <input type="file" accept=".json,application/json" onChange={handleRestore} className="hidden" />
                  </label>
                </div>
                {restoreMsg && <p className="text-sm text-primary">{restoreMsg}</p>}
              </div>
              <AutoBackup />
              <Household />
              <div className="pt-6 mt-2 border-t border-border space-y-3">
                <h3 className="text-base font-bold text-foreground">Alerts</h3>
                <p className="text-sm text-muted-foreground">
                  Get a browser notification when needs, wants or a limit reaches 80%
                  or 100%, or spending looks unusual. Each warning shows once.
                </p>
                {notificationsSupported() ? (
                  <>
                  <button
                    type="button"
                    onClick={handleToggleNotify}
                    aria-pressed={notifyOn}
                    className="h-11 lg:h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                  >
                    {notifyOn ? "Turn off notifications" : "Turn on notifications"}
                  </button>
                  {notifyOn && (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs text-muted-foreground">Also remind me about:</p>
                      {(
                        [
                          ["bills", "Bills due today, tomorrow or in two days"],
                          ["idle", "No entries for three days"],
                          ["summary", "A summary when the month is about to end"],
                        ] as const
                      ).map(([kind, label]) => (
                        <label key={kind} className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                          <input
                            type="checkbox"
                            checked={reminders[kind]}
                            onChange={() => toggleReminder(kind)}
                            className="size-4 accent-primary"
                          />
                          {label}
                        </label>
                      ))}
                      <p className="text-[11px] text-muted-foreground">
                        Reminders appear while the app is open or installed on this device.
                      </p>
                    </div>
                  )}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    This browser does not support notifications.
                  </p>
                )}
              </div>
            </Card>
          ) : activeTab === "general" ? (
            <div className="space-y-10">
          {/* Bucket Allocation Percentages (40 / 40 / 20) */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <PieChart className="size-4 text-primary" />
                  <span>How you split your money</span>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Customize your needs / wants / savings split (must
                  total 100%).
                </p>
              </div>
              <span
                className={`text-xs font-mono tabular-nums font-bold ${
                  totalPct === 100 ? "text-primary" : "text-destructive"
                }`}
              >
                Total: {totalPct}%
              </span>
            </div>

            <form onSubmit={handleSaveBuckets} className="space-y-4 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Needs (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="1"
                    value={curFund}
                    onChange={(e) => setFundPct(Number(e.target.value))}
                    className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Wants (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="1"
                    value={curFun}
                    onChange={(e) => setFunPct(Number(e.target.value))}
                    className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Savings (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="1"
                    value={curFuture}
                    onChange={(e) => setFuturePct(Number(e.target.value))}
                    className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              {totalPct !== 100 && (
                <p className="text-xs text-destructive">
                  Percentages must add up to 100% (currently {totalPct}%).
                </p>
              )}
              {bucketStatus && (
                <p className="text-xs text-primary">{bucketStatus}</p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving || totalPct !== 100}
                  className="flex items-center gap-1.5 h-11 lg:h-9 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  <Save className="size-4" />
                  <span>{saving ? "Saving..." : "Save Allocation"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFundPct(40);
                    setFunPct(40);
                    setFuturePct(20);
                  }}
                  className="h-11 lg:h-9 px-3.5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                >
                  Reset 40/40/20
                </button>
              </div>
            </form>
          </Card>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Accounts Summary Strip */}
              <Card className="grid grid-cols-2 lg:grid-cols-3 gap-6">
                <div>
                  <p className="text-xs text-muted-foreground">Total Balance</p>
                  <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-primary mt-1">
                    {formatNPR(totalAccounts)}
                  </p>
                  {accountTotals.missing.length > 0 && (
                    <p className="text-xs text-destructive mt-1">
                      No rate for {accountTotals.missing.join(", ")}; left out.
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Accounts</p>
                  <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
                    {(activeMonth.accounts ?? []).length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Active Period</p>
                  <p className="text-xl lg:text-2xl font-bold text-foreground mt-1">
                    {activeMonth.name}
                  </p>
                </div>
              </Card>

              {/* Add Bank / Wallet / Cash Account */}
              <Card className="space-y-3">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Landmark className="size-4 text-primary" />
                  <span>Add Bank or Wallet</span>
                </h2>
                <form
                  onSubmit={handleAddAccount}
                  className="grid grid-cols-1 sm:grid-cols-5 gap-3 max-w-3xl"
                >
                  <select
                    value={newAccKind}
                    onChange={(e) =>
                      setNewAccKind(e.target.value as "Bank" | "Wallet" | "Cash")
                    }
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                  >
                    <option value="Bank">Bank</option>
                    <option value="Wallet">Wallet</option>
                    <option value="Cash">Cash</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder={
                      newAccKind === "Wallet"
                        ? "e.g. eSewa, Khalti"
                        : newAccKind === "Cash"
                          ? "e.g. Cash"
                          : "e.g. LSL, PCBL, NIC Asia"
                    }
                    value={newAccName}
                    onChange={(e) => setNewAccName(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder={`Balance (${newAccCurrency})`}
                    value={newAccAmt}
                    onChange={(e) => setNewAccAmt(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                  />
                  <select
                    aria-label="Currency"
                    value={newAccCurrency}
                    onChange={(e) => setNewAccCurrency(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                  >
                    {currencies.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center justify-center gap-1.5 h-11 lg:h-9 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="size-4" />
                    <span>Add Account</span>
                  </button>
                </form>
              </Card>

              {/* Editable Accounts List */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-base font-bold text-foreground">
                    Balances ({activeMonth.name})
                  </h2>
                  {Object.keys(accountEdits).length > 0 && (
                    <button
                      type="button"
                      onClick={handleSaveAccountEdits}
                      disabled={saving}
                      className="flex items-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                    >
                      <Save className="size-4" />
                      <span>{saving ? "Saving..." : "Save Balances"}</span>
                    </button>
                  )}
                </div>

                {(activeMonth.accounts ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No bank or wallet accounts added for {activeMonth.name} yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {(activeMonth.accounts ?? []).map((acc) => (
                      <div key={acc.account}>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs text-muted-foreground font-medium">
                            {acc.account}
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveAccount(acc.account)}
                            aria-label={`Remove ${acc.account}`}
                            className="text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            step="0.01"
                            value={accountEdits[acc.account] ?? acc.amount}
                            onChange={(e) =>
                              setAccountEdits((prev) => ({
                                ...prev,
                                [acc.account]: Number(e.target.value),
                              }))
                            }
                            className="w-full min-w-0 h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                          />
                          <select
                            aria-label={`Currency of ${acc.account}`}
                            value={normaliseCurrency(acc.currency)}
                            onChange={(e) => handleChangeCurrency(acc.account, e.target.value)}
                            className="h-11 lg:h-9 px-2 rounded-md bg-background border border-input text-base lg:text-sm"
                          >
                            {Array.from(new Set([normaliseCurrency(acc.currency), ...currencies])).map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        {normaliseCurrency(acc.currency) !== "NPR" && (
                          <p className="text-xs font-mono tabular-nums text-muted-foreground mt-1">
                            {formatMoney(accountEdits[acc.account] ?? acc.amount, acc.currency)}
                            {" ≈ "}
                            {(() => {
                              const v = toNPR(accountEdits[acc.account] ?? acc.amount, acc.currency, rates);
                              return v === null ? "no rate yet" : formatNPR(v);
                            })()}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <section className="space-y-1">
                <p className="text-xs text-muted-foreground">
                  {rateInfo && Object.keys(rateInfo.rates).length > 1 ? (
                    <>
                      Exchange rates from {rateInfo.source}
                      {rateInfo.rate_date ? `, ${rateInfo.rate_date}` : ""}.
                      {Object.entries(rates)
                        .filter(([c]) => ["USD", "INR", "EUR", "GBP"].includes(c))
                        .map(([c, r]) => ` 1 ${c} = NPR ${r.toFixed(2)}`)
                        .join(" ·")}
                      {rateInfo.stale && " These could not be refreshed and may be out of date."}
                    </>
                  ) : (
                    "Exchange rates are not available yet, so only NPR accounts can be added."
                  )}{" "}
                  <button
                    type="button"
                    onClick={async () => {
                      await queryClient.fetchQuery({ queryKey: ["rates-refresh"], queryFn: () => getRates(true), staleTime: 0 });
                      await Promise.all([refetchRates(), refetch()]);
                    }}
                    disabled={ratesFetching}
                    className="text-primary underline underline-offset-2 cursor-pointer disabled:opacity-50"
                  >
                    {ratesFetching ? "Refreshing..." : "Refresh rates"}
                  </button>
                </p>
              </section>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
