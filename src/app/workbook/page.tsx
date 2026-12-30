"use client";

import { bucketLabel, bucketTargets } from "../../lib/buckets";
import { monthFigures, SAVINGS_BUCKET, spendingOnly, startedWith } from "../../lib/money";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, CalendarPlus, Coins, PieChart, Plus, Receipt } from "lucide-react";
import { totalInNPR } from "../../lib/currency";
import { openQuickAdd } from "../../lib/quickAddEvent";
import { AppShell } from "../../components/AppShell";
import { BudgetCard, MonthSum } from "../../components/BudgetCard";
import { Card } from "../../components/Card";
import { CategoryIcon } from "../../components/CategoryIcon";
import { Fold, Folds } from "../../components/Fold";
import { useRefreshMoney } from "../../lib/useRefreshMoney";
import { Sheet } from "../../components/Sheet";
import { SpendingBreakdown } from "../../components/SpendingBreakdown";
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
  type BudgetMonth,
  type CalendarMonth,
} from "../../api";
import { parseLabel } from "../../lib/bs";
import { allowanceAlerts, bucketAlerts, insightAlerts } from "../../lib/alerts";
import {
  formatDateRange,
  formatDaysLeft,
  formatNPR,
  formatShortDate,
  todayISO,
} from "../../lib/format";

const pill =
  "inline-flex items-center gap-1.5 min-h-11 lg:min-h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50";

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

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    kind: "error" | "ok";
    text: string;
  } | null>(null);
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

  const expenses = useMemo(() => activeMonth?.expenses ?? [], [activeMonth]);
  // Goal money is moved, not spent: it is kept out of every spending list here.
  const spending = useMemo(() => spendingOnly(expenses), [expenses]);
  const incomes = useMemo(() => activeMonth?.incomes ?? [], [activeMonth]);

  // Without the savings accounts.
  const startingBalance = activeMonth ? startedWith(activeMonth) : 0;
  const figures = activeMonth ? monthFigures(activeMonth) : { spent: 0, left: 0 };
  const previousLeft = previousMonth ? monthFigures(previousMonth).left : 0;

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

  const handleSyncCarryOver = async () => {
    if (!activeMonth) return;
    setSaving(true);
    try {
      await syncCarryOver(activeMonth.id);
      await refresh();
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

          </Card>

          <Card className="py-2">
            <Folds>
              <Fold icon={Receipt} label="Where it went" hint={spending.length > 0 ? `${spending.length} ${spending.length === 1 ? "category" : "categories"}` : "Nothing spent yet"} value={formatNPR(figures.spent)} startOpen>
                {spending.length > 0 && <SpendingBreakdown expenses={expenses} />}
                <button type="button" onClick={() => openQuickAdd("expense", entryDate)} className={pill}>
                  <Plus className="size-4" />
                  <span>Add spending</span>
                </button>
              </Fold>

              <Fold icon={PieChart} label="Needs and wants" hint={activeMonth.budget > 0 ? "How they use your budget" : "No budget yet"}>
                {activeMonth.budget <= 0 && (
                  <p className="text-sm text-muted-foreground">Set a budget with Edit to see how much each should get.</p>
                )}
                {bucketStats.filter((b) => b.bucket !== SAVINGS_BUCKET).map(({ bucket, target, spent, ratio }) => (
                  <div key={bucket} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{bucketLabel(bucket)}</span>
                      <span className="font-mono tabular-nums">
                        <span className="font-bold">{formatNPR(spent)}</span>
                        {target > 0 && <span className="text-xs text-muted-foreground"> of {formatNPR(target)}</span>}
                      </span>
                    </div>
                    {target > 0 && (
                      <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className={`h-full rounded-full transition-all ${spent > target ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.max(0, Math.min(100, ratio * 100))}%` }} />
                      </div>
                    )}
                  </div>
                ))}
              </Fold>

              <Fold icon={Banknote} label="Income" hint={incomes.length > 0 ? `${incomes.length} ${incomes.length === 1 ? "source" : "sources"}` : undefined} value={formatNPR(activeMonth.total_net_income)}>
                {incomes.length > 0 && (
                  <ul className="divide-y divide-border">
                    {incomes.map((inc) => (
                      <li key={inc.source} className="flex items-center gap-3 min-h-14 py-2 text-sm">
                        <CategoryIcon name={inc.source} />
                        <span className="min-w-0 flex-1 font-medium truncate">{inc.source}</span>
                        <span className="shrink-0 font-mono tabular-nums font-bold text-primary">{formatNPR(inc.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => openQuickAdd("income", entryDate)} className={pill}>
                    <Plus className="size-4" />
                    <span>Add income</span>
                  </button>
                  {incomes.length === 0 && previousMonth && previousMonth.incomes.length > 0 && (
                    <button type="button" onClick={handleCopyIncome} disabled={saving} className={pill}>
                      Copy from {previousMonth.name}
                    </button>
                  )}
                </div>
              </Fold>

              <Fold icon={Coins} label="Money left" hint="How it adds up" value={<span className={figures.left < 0 ? "text-destructive" : "text-primary"}>{formatNPR(figures.left)}</span>}>
                <MonthSum month={activeMonth} />
              </Fold>
            </Folds>
          </Card>
        </div>
      )}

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
