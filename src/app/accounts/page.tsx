"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Landmark, Plus, Save, Trash2 } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import {
  getBudgetWorkspace,
  updateBudgetMonth,
  type BudgetMonth,
} from "../../api";
import { formatDateRange, formatNPR } from "../../lib/format";

export default function AccountsPage() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });

  const months = useMemo(() => data?.months ?? [], [data]);
  const [selectedId, setSelectedId] = useState<string>("");
  const activeMonth: BudgetMonth | undefined =
    months.find((m) => m.id === selectedId) ?? months[0];

  const [accountEdits, setAccountEdits] = useState<Record<string, number>>({});
  const [newAccKind, setNewAccKind] = useState<"Bank" | "Wallet" | "Cash">(
    "Bank",
  );
  const [newAccName, setNewAccName] = useState("");
  const [newAccAmt, setNewAccAmt] = useState("");
  const [saving, setSaving] = useState(false);

  const totalAccounts = useMemo(
    () =>
      (activeMonth?.accounts ?? []).reduce(
        (s, a) => s + (accountEdits[a.account] ?? a.amount),
        0,
      ),
    [activeMonth, accountEdits],
  );

  const saveAccounts = async (
    nextAccounts: { account: string; amount: number }[],
  ) => {
    if (!activeMonth) return;
    setSaving(true);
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
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdits = async () => {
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
      {Object.keys(accountEdits).length > 0 && (
        <button
          type="button"
          onClick={handleSaveEdits}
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
      title="Bank & Wallet Accounts"
      subtitle={
        activeMonth
          ? `${activeMonth.name} • ${formatDateRange(activeMonth.start_date, activeMonth.end_date)}`
          : "Track balances across banks, wallets, and cash"
      }
      actions={actions}
    >
      {isLoading ? (
        <div className="space-y-4">
          <div className="h-16 rounded-md bg-muted animate-pulse" />
          <div className="h-48 rounded-md bg-muted animate-pulse" />
        </div>
      ) : !activeMonth ? (
        <p className="text-sm text-muted-foreground py-8">
          No Nepali months found. Open Workbook to initialize your current month.
        </p>
      ) : (
        <div className="space-y-8">
          {/* Summary Strip */}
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
            <h2 className="text-base font-bold text-foreground">
              Balances ({activeMonth.name})
            </h2>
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
    </AppShell>
  );
}
