"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus } from "lucide-react";
import { clsx } from "clsx";
import { GoalHint } from "./GoalHint";
import {
  addSingleTransaction,
  addTagEntry,
  errorMessage,
  getBudgetWorkspace,
  pickCurrentMonth,
  updateBudgetMonth,
} from "../api";
import { convert } from "../lib/currency";
import { BUCKET_NAMES } from "../lib/quickadd";

type Kind = "expense" | "income";

const inputClass =
  "w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm";

const today = () => new Date().toISOString().split("T")[0];

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Records an entry the same way the quick-add button does: into the current
 * Nepali month (category + bucket, or income source), moving the chosen account
 * balance, with an optional #tag. Expenses are also logged in the transaction list.
 */
export function TransactionModal({ isOpen, onClose }: TransactionModalProps) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
    enabled: isOpen,
  });

  const months = useMemo(() => data?.months ?? [], [data]);
  const activeMonth = pickCurrentMonth(months);
  const [date, setDate] = useState(today);
  const accounts = useMemo(() => activeMonth?.accounts ?? [], [activeMonth]);
  const rates = useMemo(() => data?.rates ?? { NPR: 1 }, [data]);

  const [kind, setKind] = useState<Kind>("expense");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [bucketPick, setBucketPick] = useState<string | null>(null);
  const [account, setAccount] = useState("");
  const [tag, setTag] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Category -> its usual bucket (most used), plus how often each is used.
  const known = useMemo(() => {
    const per = new Map<string, { name: string; uses: Map<string, number>; n: number }>();
    for (const m of months) {
      for (const e of m.expenses ?? []) {
        const key = e.category.toLowerCase();
        const row = per.get(key) ?? { name: e.category, uses: new Map(), n: 0 };
        row.uses.set(e.bucket, (row.uses.get(e.bucket) ?? 0) + 1);
        row.n += 1;
        per.set(key, row);
      }
    }
    return [...per.entries()]
      .map(([key, r]) => ({
        key,
        name: r.name,
        n: r.n,
        bucket: [...r.uses.entries()].sort((a, b) => b[1] - a[1])[0][0],
      }))
      .sort((a, b) => b.n - a.n);
  }, [months]);

  const incomeSources = useMemo(() => {
    const seen = new Map<string, string>();
    for (const m of months)
      for (const i of m.incomes ?? [])
        if (!seen.has(i.source.toLowerCase())) seen.set(i.source.toLowerCase(), i.source);
    return [...seen.values()];
  }, [months]);

  const match = known.find((k) => k.key === name.trim().toLowerCase());
  const bucket = bucketPick ?? match?.bucket ?? "Fundamentals";
  const suggestions =
    kind === "expense"
      ? known.filter((k) => k.name.toLowerCase().includes(name.trim().toLowerCase())).slice(0, 8).map((k) => k.name)
      : incomeSources.filter((s) => s.toLowerCase().includes(name.trim().toLowerCase())).slice(0, 8);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const handleClose = () => {
    setError("");
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = name.trim();
    const value = parseFloat(amount);
    if (!label) {
      setError(kind === "income" ? "Say where the income came from." : "Say what it was for.");
      return;
    }
    if (Number.isNaN(value) || value <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    if (!activeMonth) {
      setError("Your current month is still loading. Try again in a moment.");
      return;
    }

    const canonical = known.find((k) => k.key === label.toLowerCase())?.name ?? label;
    const tagName = tag.trim().replace(/^#/, "").toLowerCase();
    if (tagName && !/^[a-z0-9][a-z0-9_-]{0,29}$/.test(tagName)) {
      setError("A tag is one word: letters, numbers, - or _.");
      return;
    }

    let nextAccounts = accounts;
    if (account) {
      const target = accounts.find((a) => a.account === account);
      if (target) {
        const delta = convert(kind === "income" ? value : -value, "NPR", target.currency, rates);
        if (delta === null) {
          setError("There is no exchange rate for that account's currency yet. Refresh rates in Settings.");
          return;
        }
        nextAccounts = accounts.map((a) =>
          a.account === account ? { ...a, amount: Math.round((a.amount + delta) * 100) / 100 } : a,
        );
      }
    }

    let incomes = activeMonth.incomes ?? [];
    let expenses = activeMonth.expenses ?? [];
    if (kind === "income") {
      const i = incomes.findIndex((x) => x.source.toLowerCase() === canonical.toLowerCase());
      incomes =
        i >= 0
          ? incomes.map((x, n) => (n === i ? { ...x, amount: x.amount + value } : x))
          : [...incomes, { source: canonical, amount: value }];
    } else {
      const i = expenses.findIndex(
        (x) => x.category.toLowerCase() === canonical.toLowerCase() && x.bucket === bucket,
      );
      expenses =
        i >= 0
          ? expenses.map((x, n) => (n === i ? { ...x, amount: x.amount + value } : x))
          : [...expenses, { category: canonical, bucket, amount: value }];
    }

    setError("");
    setIsSubmitting(true);
    try {
      await updateBudgetMonth(activeMonth.id, {
        starting_balance: activeMonth.starting_balance,
        total_net_income:
          kind === "income" ? incomes.reduce((s, x) => s + x.amount, 0) : activeMonth.total_net_income,
        budget: activeMonth.budget,
        goal_fundamentals_pct: activeMonth.goal_fundamentals_pct,
        goal_fun_pct: activeMonth.goal_fun_pct,
        goal_future_pct: activeMonth.goal_future_pct,
        incomes,
        expenses,
        accounts: nextAccounts,
      });
      // The month is saved; the list entry and tag are extras that must not fail the save.
      if (kind === "expense") {
        try {
          await addSingleTransaction({ description: canonical, amount: value, date: date || today() });
        } catch {
          /* list entry is optional */
        }
        if (tagName) {
          try {
            await addTagEntry({ tag: tagName, amount: value, category: canonical, date: date || today() });
          } catch {
            /* tag is optional */
          }
        }
      }
      await Promise.all(
        ["budget-workspace", "transactions", "transaction-totals", "xlsx-prediction", "insights", "allowances", "tags", "savings", "networth"].map(
          (key) => queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
      setName("");
      setAmount("");
      setTag("");
      setBucketPick(null);
      setDate(today());
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Could not save. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center lg:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/30 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-tx-title"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.18 }}
            className="relative w-full lg:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-xl lg:rounded-xl bg-popover text-popover-foreground border-t lg:border border-border shadow-lg p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pb-6"
          >
            <div className="lg:hidden h-1 w-9 rounded-full bg-muted-foreground/30 mx-auto mb-4" />

            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 id="add-tx-title" className="text-lg font-bold text-balance">
                  Add Transaction
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {activeMonth ? `Saving to ${activeMonth.name}` : "Loading your current month…"}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div role="tablist" className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-md bg-muted">
              {(["expense", "income"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={kind === k}
                  onClick={() => {
                    setKind(k);
                    setName("");
                  }}
                  className={clsx(
                    "h-9 rounded-sm text-sm font-medium transition-colors cursor-pointer",
                    kind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {k === "expense" ? "Expense" : "Income"}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="tx-desc" className="block text-xs text-muted-foreground mb-1">
                  {kind === "income" ? "Source" : "Category"}
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  autoFocus
                  required
                  placeholder={kind === "income" ? "e.g. Salary, Freelance" : "e.g. Groceries, Coffee"}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
                {suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {suggestions.map((label) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setName(label)}
                        aria-pressed={label.toLowerCase() === name.trim().toLowerCase()}
                        className={clsx(
                          "px-2.5 py-1 rounded-sm text-xs font-medium transition cursor-pointer",
                          label.toLowerCase() === name.trim().toLowerCase()
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-secondary-foreground hover:opacity-80",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tx-amount" className="block text-xs text-muted-foreground mb-1">
                    Amount (NPR)
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="1500.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={clsx(inputClass, "font-mono tabular-nums")}
                  />
                </div>
                <div>
                  <label htmlFor="tx-account" className="block text-xs text-muted-foreground mb-1">
                    {kind === "income" ? "Paid into" : "Paid from"}
                  </label>
                  <select
                    id="tx-account"
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">No account</option>
                    {accounts.map((a) => (
                      <option key={a.account} value={a.account}>
                        {a.account}
                        {a.currency && a.currency !== "NPR" ? ` (${a.currency})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {kind === "expense" && (
                <>
                  <div>
                    <span className="block text-xs text-muted-foreground mb-1">Bucket</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {BUCKET_NAMES.map((b) => (
                        <button
                          key={b}
                          type="button"
                          aria-pressed={bucket === b}
                          onClick={() => setBucketPick(b)}
                          className={clsx(
                            "h-11 lg:h-9 rounded-md border text-xs font-medium transition-colors cursor-pointer",
                            bucket === b
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-input text-muted-foreground hover:bg-accent",
                          )}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                    <GoalHint bucket={bucket} category={name} />
                    {match && bucketPick === null && (
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {match.name} usually goes in {match.bucket}.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="tx-tag" className="block text-xs text-muted-foreground mb-1">
                        Tag (optional)
                      </label>
                      <input
                        id="tx-tag"
                        type="text"
                        placeholder="e.g. dashain, trip"
                        value={tag}
                        onChange={(e) => setTag(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="tx-date" className="text-xs text-muted-foreground">
                          Date
                        </label>
                        <button
                          type="button"
                          onClick={() => setDate(today())}
                          className="text-xs font-medium text-primary hover:opacity-80 cursor-pointer"
                        >
                          Today
                        </button>
                      </div>
                      <input
                        id="tx-date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className={clsx(inputClass, "font-mono tabular-nums")}
                      />
                    </div>
                  </div>
                </>
              )}

              {error && (
                <p role="alert" className="text-xs text-destructive">
                  {error}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-11 lg:h-10 px-4 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !activeMonth}
                  className="flex-1 h-11 lg:h-10 flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 active:scale-[0.99] transition cursor-pointer disabled:opacity-50"
                >
                  <Plus className="size-4" />
                  <span>{isSubmitting ? "Saving..." : kind === "income" ? "Save Income" : "Save Expense"}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
