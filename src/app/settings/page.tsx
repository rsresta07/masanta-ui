"use client";

import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Landmark, PieChart, Plus, Save, Trash2 } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import {
  errorMessage,
  getBudgetWorkspace,
  pickCurrentMonth,
  updateBudgetMonth,
  type BudgetMonth,
} from "../../api";
import { formatDateRange, formatNPR } from "../../lib/format";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });

  const months = useMemo(() => data?.months ?? [], [data]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"general" | "accounts">(() => {
    if (typeof window === "undefined") return "general";
    return new URLSearchParams(window.location.search).get("tab") === "accounts"
      ? "accounts"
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const curFund = fundPct ?? activeMonth?.goal_fundamentals_pct ?? 40;
  const curFun = funPct ?? activeMonth?.goal_fun_pct ?? 40;
  const curFuture = futurePct ?? activeMonth?.goal_future_pct ?? 20;
  const totalPct = Math.round((curFund + curFun + curFuture) * 100) / 100;

  const totalAccounts = useMemo(
    () =>
      (activeMonth?.accounts ?? []).reduce(
        (s, a) => s + (accountEdits[a.account] ?? a.amount),
        0,
      ),
    [activeMonth, accountEdits],
  );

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
      setBucketStatus("Bucket allocation saved.");
      await Promise.all([
        refetch(),
        queryClient.invalidateQueries({ queryKey: ["xlsx-prediction"] }),
      ]);
    } catch (e) {
      setError(errorMessage(e, "Could not save. Your change was not applied."));
    } finally {
      setSaving(false);
    }
  };

  const saveAccounts = async (
    nextAccounts: { account: string; amount: number }[],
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
    }));
    const existingIdx = current.findIndex(
      (a) => a.account.toLowerCase() === label.toLowerCase(),
    );
    const next =
      existingIdx >= 0
        ? current.map((a, i) => (i === existingIdx ? { ...a, amount: amt } : a))
        : [...current, { account: label, amount: amt }];

    setNewAccName("");
    setNewAccAmt("");
    await saveAccounts(next);
  };

  const handleRemoveAccount = async (accountName: string) => {
    if (!activeMonth) return;
    const next = (activeMonth.accounts ?? [])
      .filter((a) => a.account !== accountName)
      .map((a) => ({
        account: a.account,
        amount: accountEdits[a.account] ?? a.amount,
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
          className="flex items-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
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
          : "Bucket allocation percentages and bank/wallet accounts"
      }
      actions={actions}
    >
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
        <div className="space-y-8">
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {/* Settings Tabs */}
          <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted">
            <button
              type="button"
              onClick={() => setActiveTab("general")}
              className={`h-9 px-4 rounded-md text-sm font-medium transition cursor-pointer ${
                activeTab === "general"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              General
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("accounts")}
              className={`h-9 px-4 rounded-md text-sm font-medium transition cursor-pointer ${
                activeTab === "accounts"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Accounts
            </button>
          </div>

          {activeTab === "general" ? (
            <div className="space-y-10">
          {/* Bucket Allocation Percentages (40 / 40 / 20) */}
          <section className="space-y-4 pb-8 border-b border-border">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <PieChart className="size-4 text-primary" />
                  <span>Budget Bucket Allocation (%)</span>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Customize your Fundamentals / Fun / Future You split (must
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
                    Fundamentals (%)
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
                    Fun Bucket (%)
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
                    Future You (%)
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
                  className="flex items-center gap-1.5 h-11 lg:h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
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
                  className="h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                >
                  Reset 40/40/20
                </button>
              </div>
            </form>
          </section>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Accounts Summary Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-3 gap-6 pb-6 border-b border-border">
                <div>
                  <p className="text-xs text-muted-foreground">Total Balance</p>
                  <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-primary mt-1">
                    {formatNPR(totalAccounts)}
                  </p>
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
              </section>

              {/* Add Bank / Wallet / Cash Account */}
              <section className="space-y-3 pb-6 border-b border-border">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Landmark className="size-4 text-primary" />
                  <span>Add Bank or Wallet</span>
                </h2>
                <form
                  onSubmit={handleAddAccount}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-3 max-w-2xl"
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
                    placeholder="Balance (NPR)"
                    value={newAccAmt}
                    onChange={(e) => setNewAccAmt(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center justify-center gap-1.5 h-11 lg:h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="size-4" />
                    <span>Add Account</span>
                  </button>
                </form>
              </section>

              {/* Editable Accounts List */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-base font-bold text-foreground">
                    Balances ({activeMonth.name})
                  </h2>
                  {Object.keys(accountEdits).length > 0 && (
                    <button
                      type="button"
                      onClick={handleSaveAccountEdits}
                      disabled={saving}
                      className="flex items-center gap-1.5 h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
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
                          className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
