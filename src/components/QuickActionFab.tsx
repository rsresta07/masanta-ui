"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Info, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { clsx } from "clsx";
import {
  addTagEntry,
  errorMessage,
  getBudgetWorkspace,
  pickCurrentMonth,
  updateBudgetMonth,
  type BudgetMonth,
} from "../api";
import { convert, formatMoney, normaliseCurrency } from "../lib/currency";
import { GoalHint } from "./GoalHint";
import { parseQuickAdd } from "../lib/quickadd";

const TOOLTIP_DELAY_MS = 250;

const todayISO = () => new Date().toISOString().split("T")[0];

type ActionTab = "expense" | "transfer" | "income";

const BUCKETS = ["Fundamentals", "Fun Bucket", "Future You"] as const;

export function QuickActionFab() {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<ActionTab>("expense");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { data } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });

  const months = useMemo(() => data?.months ?? [], [data]);
  // The entry date picks the Nepali month it is saved into (default: today).
  const [entryDate, setEntryDate] = useState(todayISO);
  const dateMonth: BudgetMonth | undefined = months.find(
    (m) => entryDate >= m.start_date.slice(0, 10) && entryDate <= m.end_date.slice(0, 10),
  );
  const noMonthForDate = months.length > 0 && !!entryDate && !dateMonth;
  const activeMonth: BudgetMonth | undefined =
    entryDate === todayISO() || !entryDate ? pickCurrentMonth(months) : dateMonth;
  const noMonthMessage = noMonthForDate
    ? "No month covers that date. Pick a date inside one of your months."
    : "Your current month is still loading. Try again in a moment.";
  const accounts = useMemo(
    () => activeMonth?.accounts ?? [],
    [activeMonth],
  );
  const rates = useMemo(() => data?.rates ?? { NPR: 1 }, [data]);

  /**
   * Moves an account balance by an amount given in NPR (expenses and income are
   * always NPR). Returns null when the account is in a currency with no rate.
   */
  const shiftAccount = (name: string, nprDelta: number) => {
    const target = accounts.find((a) => a.account === name);
    if (!target) return accounts;
    const delta = convert(nprDelta, "NPR", target.currency, rates);
    if (delta === null) return null;
    return accounts.map((a) =>
      a.account === name ? { ...a, amount: Math.round((a.amount + delta) * 100) / 100 } : a,
    );
  };

  // Expense state
  const [expCategory, setExpCategory] = useState("");
  const [expBucket, setExpBucket] = useState<string>("Fundamentals");
  const [expAmount, setExpAmount] = useState("");
  const [expAccountPick, setExpAccountPick] = useState<string | null>(null);
  const [bucketTouched, setBucketTouched] = useState(false);
  const categoryRef = useRef<HTMLInputElement>(null);

  // Transfer state
  const [fromAcc, setFromAcc] = useState("");
  const [toAcc, setToAcc] = useState("");
  const [transferAmount, setTransferAmount] = useState("");

  // Income state
  const [incSource, setIncSource] = useState("");
  const [incAmount, setIncAmount] = useState("");
  const [incAccountPick, setIncAccountPick] = useState<string | null>(null);

  // Remember which account was used last so the common case needs no extra taps.
  const rememberedAccount = (key: string) => {
    if (typeof window === "undefined") return "";
    const stored = localStorage.getItem(key) ?? "";
    return accounts.some((a) => a.account === stored) ? stored : "";
  };
  const expAccount = expAccountPick ?? rememberedAccount("qe-expense-account");
  const incAccount = incAccountPick ?? rememberedAccount("qe-income-account");
  const setExpAccount = (v: string) => {
    setExpAccountPick(v);
    if (typeof window !== "undefined") localStorage.setItem("qe-expense-account", v);
  };
  const setIncAccount = (v: string) => {
    setIncAccountPick(v);
    if (typeof window !== "undefined") localStorage.setItem("qe-income-account", v);
  };

  // Category -> its usual bucket, learned from every month so far.
  const knownCategories = useMemo(() => {
    const counts = new Map<string, Map<string, number>>();
    const names = new Map<string, string>();
    for (const m of months) {
      for (const e of m.expenses ?? []) {
        const key = e.category.toLowerCase();
        names.set(key, names.get(key) ?? e.category);
        const per = counts.get(key) ?? new Map<string, number>();
        per.set(e.bucket, (per.get(e.bucket) ?? 0) + 1);
        counts.set(key, per);
      }
    }
    const out = new Map<string, { name: string; bucket: string }>();
    for (const [key, per] of counts) {
      out.set(key, {
        name: names.get(key) ?? key,
        bucket: [...per.entries()].sort((a, b) => b[1] - a[1])[0][0],
      });
    }
    return out;
  }, [months]);

  const handleCategoryChange = (value: string) => {
    setExpCategory(value);
    const known = knownCategories.get(value.trim().toLowerCase());
    if (known && !bucketTouched) setExpBucket(known.bucket);
  };

  const effectiveFrom = fromAcc || accounts[0]?.account || "";
  const effectiveTo =
    toAcc ||
    accounts.find((a) => a.account !== effectiveFrom)?.account ||
    accounts[0]?.account ||
    "";

  const resetForms = () => {
    setError("");
    setExpCategory("");
    setExpAmount("");
    setBucketTouched(false);
    setTransferAmount("");
    setIncSource("");
    setIncAmount("");
    setEntryDate(todayISO());
  };

  const handleClose = () => {
    setIsOpen(false);
    setError("");
    setEntryDate(todayISO());
  };

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
      queryClient.invalidateQueries({ queryKey: ["xlsx-prediction"] }),
      queryClient.invalidateQueries({ queryKey: ["insights"] }),
      queryClient.invalidateQueries({ queryKey: ["allowances"] }),
      queryClient.invalidateQueries({ queryKey: ["savings"] }),
      queryClient.invalidateQueries({ queryKey: ["networth"] }),
    ]);
  };

  // One-line entry: "coffee 150 #fun esewa" or "+salary 30000 cash".
  const [quickLine, setQuickLine] = useState("");
  const [showSyntax, setShowSyntax] = useState(false);
  const syntaxTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Tooltips open after TOOLTIP_DELAY_MS so brushing past the icon stays quiet.
  const openSyntax = (immediate = false) => {
    if (syntaxTimer.current) clearTimeout(syntaxTimer.current);
    if (immediate) setShowSyntax(true);
    else syntaxTimer.current = setTimeout(() => setShowSyntax(true), TOOLTIP_DELAY_MS);
  };
  const closeSyntax = () => {
    if (syntaxTimer.current) clearTimeout(syntaxTimer.current);
    setShowSyntax(false);
  };
  useEffect(() => () => { if (syntaxTimer.current) clearTimeout(syntaxTimer.current); }, []);
  const [saveTemplate, setSaveTemplate] = useState(false);
  // Saved lines you tap to add again ("bus 20", "tea 30 #fun cash"). Kept on this device.
  const [templates, setTemplates] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = JSON.parse(localStorage.getItem("quick-templates") ?? "[]");
      return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  });
  const storeTemplates = (next: string[]) => {
    setTemplates(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("quick-templates", JSON.stringify(next));
    }
  };
  const handleQuickLine = async (e: React.FormEvent, override?: string) => {
    e.preventDefault();
    const line = override ?? quickLine;
    if (!activeMonth) {
      setError(noMonthMessage);
      return;
    }
    const parsed = parseQuickAdd(
      line,
      accounts.map((a) => a.account),
    );
    if (!parsed) {
      setError('Type a name and an amount, e.g. "coffee 150 #fun esewa".');
      return;
    }
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    const known = knownCategories.get(parsed.category.toLowerCase());
    const bucket = parsed.bucket ?? known?.bucket ?? "Fundamentals";
    const category = known?.name ?? parsed.category;
    const delta = parsed.income ? parsed.amount : -parsed.amount;
    const nextAccounts = parsed.account ? shiftAccount(parsed.account, delta) : accounts;
    if (!nextAccounts) {
      setError("There is no exchange rate for that account's currency yet. Refresh rates in Settings.");
      return;
    }

    let nextIncomes = activeMonth.incomes ?? [];
    let nextExpenses = activeMonth.expenses ?? [];
    if (parsed.income) {
      const i = nextIncomes.findIndex(
        (x) => x.source.toLowerCase() === category.toLowerCase(),
      );
      nextIncomes =
        i >= 0
          ? nextIncomes.map((x, n) =>
              n === i ? { ...x, amount: x.amount + parsed.amount } : x,
            )
          : [...nextIncomes, { source: category, amount: parsed.amount }];
    } else {
      // One receipt can cover several categories; a plain line is a single part.
      const parts = parsed.splits?.length
        ? parsed.splits.map((p) => {
            const k = knownCategories.get(p.category.toLowerCase());
            return {
              category: k?.name ?? p.category,
              bucket: p.bucket ?? k?.bucket ?? bucket,
              amount: p.amount,
            };
          })
        : [{ category, bucket, amount: parsed.amount }];
      for (const part of parts) {
        const i = nextExpenses.findIndex(
          (x) =>
            x.category.toLowerCase() === part.category.toLowerCase() &&
            x.bucket === part.bucket,
        );
        nextExpenses =
          i >= 0
            ? nextExpenses.map((x, n) =>
                n === i ? { ...x, amount: x.amount + part.amount } : x,
              )
            : [...nextExpenses, part];
      }
    }

    setSaving(true);
    setError("");
    try {
      await updateBudgetMonth(activeMonth.id, {
        starting_balance: activeMonth.starting_balance,
        total_net_income: parsed.income
          ? nextIncomes.reduce((sum, x) => sum + x.amount, 0)
          : activeMonth.total_net_income,
        budget: activeMonth.budget,
        goal_fundamentals_pct: activeMonth.goal_fundamentals_pct,
        goal_fun_pct: activeMonth.goal_fun_pct,
        goal_future_pct: activeMonth.goal_future_pct,
        incomes: nextIncomes,
        expenses: nextExpenses,
        accounts: nextAccounts,
      });
      if (parsed.tag && !parsed.income) {
        // The month is already saved; a failed tag must not look like a failed expense.
        try {
          await addTagEntry({
            tag: parsed.tag,
            amount: parsed.amount,
            category: parsed.splits ? parsed.category : category,
            date: entryDate,
          });
          await queryClient.invalidateQueries({ queryKey: ["tags"] });
        } catch {
          /* the tag is optional */
        }
      }
      await invalidateAll();
      const trimmed = line.trim();
      if (saveTemplate && trimmed && !templates.includes(trimmed)) {
        storeTemplates([...templates, trimmed].slice(-8));
      }
      setQuickLine("");
      setSaveTemplate(false);
      setIsOpen(false);
    } catch (err) {
      setError(errorMessage(err, "Could not save."));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMonth) {
      setError(noMonthMessage);
      return;
    }
    setError("");

    if (tab === "expense") {
      const cat = expCategory.trim();
      const amt = parseFloat(expAmount);
      if (!cat || Number.isNaN(amt) || amt <= 0) {
        setError("Enter a valid category and positive amount.");
        return;
      }

      const currentExpenses = activeMonth.expenses ?? [];
      const existingIdx = currentExpenses.findIndex(
        (item) =>
          item.category.toLowerCase() === cat.toLowerCase() &&
          item.bucket === expBucket,
      );
      const nextExpenses =
        existingIdx >= 0
          ? currentExpenses.map((item, i) =>
              i === existingIdx ? { ...item, amount: item.amount + amt } : item,
            )
          : [
              ...currentExpenses,
              { category: cat, bucket: expBucket, amount: amt },
            ];

      const nextAccounts = expAccount ? shiftAccount(expAccount, -amt) : accounts;
      if (!nextAccounts) {
        setError("There is no exchange rate for that account's currency yet. Refresh rates in Settings.");
        return;
      }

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
          expenses: nextExpenses,
          accounts: nextAccounts,
        });
        await invalidateAll();
        resetForms();
        setIsOpen(false);
      } catch (err) {
        setError(errorMessage(err, "Could not save expense."));
      } finally {
        setSaving(false);
      }
      return;
    }

    if (tab === "transfer") {
      const amt = parseFloat(transferAmount);
      if (!effectiveFrom || !effectiveTo) {
        setError("Add at least two accounts in Settings or Accounts first.");
        return;
      }
      if (effectiveFrom === effectiveTo) {
        setError("Select two different accounts to transfer between.");
        return;
      }
      if (Number.isNaN(amt) || amt <= 0) {
        setError("Enter a valid positive transfer amount.");
        return;
      }

      // The amount is in the sending account's currency; the receiver gets it converted.
      const sender = accounts.find((a) => a.account === effectiveFrom);
      const receiver = accounts.find((a) => a.account === effectiveTo);
      const received = convert(amt, sender?.currency, receiver?.currency, rates);
      if (received === null) {
        setError("There is no exchange rate for one of these currencies yet. Refresh rates in Settings.");
        return;
      }
      const nextAccounts = accounts.map((a) => {
        if (a.account === effectiveFrom) return { ...a, amount: Math.round((a.amount - amt) * 100) / 100 };
        if (a.account === effectiveTo) return { ...a, amount: Math.round((a.amount + received) * 100) / 100 };
        return a;
      });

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
        await invalidateAll();
        resetForms();
        setIsOpen(false);
      } catch (err) {
        setError(errorMessage(err, "Could not complete bank transfer."));
      } finally {
        setSaving(false);
      }
      return;
    }

    // Income
    const src = incSource.trim();
    const amt = parseFloat(incAmount);
    if (!src || Number.isNaN(amt) || amt <= 0) {
      setError("Enter a valid income source and positive amount.");
      return;
    }

    const currentIncomes = activeMonth.incomes ?? [];
    const existingIdx = currentIncomes.findIndex(
      (i) => i.source.toLowerCase() === src.toLowerCase(),
    );
    const nextIncomes =
      existingIdx >= 0
        ? currentIncomes.map((item, i) =>
            i === existingIdx ? { ...item, amount: item.amount + amt } : item,
          )
        : [...currentIncomes, { source: src, amount: amt }];

    const nextTotalNetIncome = nextIncomes.reduce((s, i) => s + i.amount, 0);
    const nextAccounts = incAccount ? shiftAccount(incAccount, amt) : accounts;
    if (!nextAccounts) {
      setError("There is no exchange rate for that account's currency yet. Refresh rates in Settings.");
      return;
    }

    setSaving(true);
    try {
      await updateBudgetMonth(activeMonth.id, {
        starting_balance: activeMonth.starting_balance,
        total_net_income: nextTotalNetIncome,
        budget: activeMonth.budget,
        goal_fundamentals_pct: activeMonth.goal_fundamentals_pct,
        goal_fun_pct: activeMonth.goal_fun_pct,
        goal_future_pct: activeMonth.goal_future_pct,
        incomes: nextIncomes,
        expenses: activeMonth.expenses ?? [],
        accounts: nextAccounts,
      });
      await invalidateAll();
      resetForms();
      setIsOpen(false);
    } catch (err) {
      setError(errorMessage(err, "Could not save income."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="fixed bottom-[calc(8.5rem+env(safe-area-inset-bottom))] lg:bottom-22 right-4 lg:right-6 z-50 w-[calc(100vw-2rem)] sm:w-96 max-h-[calc(100dvh-10.5rem)] overflow-y-auto rounded-xl bg-popover text-popover-foreground border border-border shadow-lg p-5 origin-bottom-right"
            >
              <div className="mb-4">
                <h2 className="text-base font-bold text-balance">Quick Entry</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {activeMonth
                    ? `Saving to ${activeMonth.name}`
                    : noMonthForDate
                      ? "No month covers that date"
                      : "Add an expense, bank transfer, or income"}
                </p>
              </div>

              <div className="mb-4 flex items-center justify-between gap-3">
                <label htmlFor="qe-date" className="text-xs text-muted-foreground">
                  Date
                </label>
                <div className="flex items-center gap-2">
                  {entryDate !== todayISO() && (
                    <button
                      type="button"
                      onClick={() => setEntryDate(todayISO())}
                      className="text-xs font-medium text-primary hover:opacity-80 cursor-pointer"
                    >
                      Today
                    </button>
                  )}
                  <input
                    id="qe-date"
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <form onSubmit={handleQuickLine} className="mb-4">
                <div className="relative mb-1 flex items-center gap-1">
                  <label className="text-xs text-muted-foreground">
                    Type it in one line
                  </label>
                  <button
                    type="button"
                    aria-label="How to type a line"
                    aria-expanded={showSyntax}
                    onClick={() => (showSyntax ? closeSyntax() : openSyntax(true))}
                    onBlur={closeSyntax}
                    onFocus={() => openSyntax()}
                    onMouseEnter={() => openSyntax()}
                    onMouseLeave={closeSyntax}
                    className="group flex items-center justify-center size-6 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <Info className="size-3.5" />
                  </button>
                  {showSyntax && (
                    <div
                      role="tooltip"
                      className="absolute left-0 top-full z-10 mt-1 w-72 max-w-[calc(100vw-4rem)] rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
                    >
                      Amount, #fun / #fund / #future, an account name, + for
                      income, #tag to track a trip or festival. Split a receipt:
                      mart 3000 = food 2000 + household.
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={quickLine}
                    onChange={(e) => setQuickLine(e.target.value)}
                    placeholder="coffee 150 #fun esewa"
                    className="flex-1 min-w-0 h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={saving || !quickLine.trim()}
                    className="h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
                <label className="flex items-center gap-2 mt-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveTemplate}
                    onChange={(e) => setSaveTemplate(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  Save this line for one-tap use
                </label>
                {templates.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {templates.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center h-9 rounded-md bg-secondary text-secondary-foreground text-xs font-medium"
                      >
                        <button
                          type="button"
                          disabled={saving}
                          onClick={(e) => handleQuickLine(e, t)}
                          className="h-9 pl-3 pr-2 rounded-l-md hover:bg-accent transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {t}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${t}`}
                          onClick={() => storeTemplates(templates.filter((x) => x !== t))}
                          className="h-9 px-2 rounded-r-md text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </form>

              {/* Action Type Switcher */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-muted mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setTab("expense");
                    setError("");
                  }}
                  className={clsx(
                    "flex items-center justify-center gap-1.5 h-9 rounded-md text-xs font-medium transition cursor-pointer",
                    tab === "expense"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <TrendingDown className="size-3.5" />
                  <span>Expense</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("transfer");
                    setError("");
                  }}
                  className={clsx(
                    "flex items-center justify-center gap-1.5 h-9 rounded-md text-xs font-medium transition cursor-pointer",
                    tab === "transfer"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <ArrowLeftRight className="size-3.5" />
                  <span>Transfer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("income");
                    setError("");
                  }}
                  className={clsx(
                    "flex items-center justify-center gap-1.5 h-9 rounded-md text-xs font-medium transition cursor-pointer",
                    tab === "income"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <TrendingUp className="size-3.5" />
                  <span>Income</span>
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex flex-col justify-between min-h-[210px] gap-4"
              >
                <div className="space-y-4">
                {tab === "expense" && (
                  <>
                    <div
                      className={
                        accounts.length > 0 ? "grid grid-cols-2 gap-3" : ""
                      }
                    >
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">
                          Category
                        </label>
                        <input
                          ref={categoryRef}
                          type="text"
                          required
                          list="quick-entry-categories"
                          placeholder="e.g. Groceries, Rent, Coffee"
                          value={expCategory}
                          onChange={(e) => handleCategoryChange(e.target.value)}
                          className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                        />
                        <datalist id="quick-entry-categories">
                          {[...knownCategories.values()].map((c) => (
                            <option key={c.name} value={c.name} />
                          ))}
                        </datalist>
                      </div>

                      {accounts.length > 0 && (
                        <div>
                          <label className="block text-xs text-muted-foreground mb-1">
                            Paid From (Optional)
                          </label>
                          <select
                            value={expAccount}
                            onChange={(e) => setExpAccount(e.target.value)}
                            className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                          >
                            <option value="">
                              Don&apos;t adjust account balance
                            </option>
                            {accounts.map((a) => (
                              <option key={a.account} value={a.account}>
                                {a.account} (<span className="amt">{formatMoney(a.amount, a.currency)}</span>)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">
                          Bucket
                        </label>
                        <select
                          value={expBucket}
                          onChange={(e) => {
                            setExpBucket(e.target.value);
                            setBucketTouched(true);
                          }}
                          className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                        >
                          {BUCKETS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                        <GoalHint bucket={expBucket} category={expCategory} />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">
                          Amount (NPR)
                        </label>
                        <input
                          type="number"
                          required
                          step="0.01"
                          min="0.01"
                          placeholder="0.00"
                          value={expAmount}
                          onChange={(e) => setExpAmount(e.target.value)}
                          className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                        />
                      </div>
                    </div>
                  </>
                )}

                {tab === "transfer" && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">
                          From Account
                        </label>
                        <select
                          value={effectiveFrom}
                          onChange={(e) => setFromAcc(e.target.value)}
                          className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                        >
                          {accounts.map((a) => (
                            <option key={a.account} value={a.account}>
                              {a.account} (<span className="amt">{formatMoney(a.amount, a.currency)}</span>)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">
                          To Account
                        </label>
                        <select
                          value={effectiveTo}
                          onChange={(e) => setToAcc(e.target.value)}
                          className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                        >
                          {accounts.map((a) => (
                            <option key={a.account} value={a.account}>
                              {a.account} (<span className="amt">{formatMoney(a.amount, a.currency)}</span>)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-muted-foreground mb-1">
                        Transfer Amount ({normaliseCurrency(accounts.find((a) => a.account === effectiveFrom)?.currency)})
                      </label>
                      <input
                        type="number"
                        required
                        step="0.01"
                        min="0.01"
                        placeholder="0.00"
                        value={transferAmount}
                        onChange={(e) => setTransferAmount(e.target.value)}
                        className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                      />
                    </div>
                  </>
                )}

                {tab === "income" && (
                  <>
                    <div>
                      <label className="block text-xs text-muted-foreground mb-1">
                        Income Source
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Salary, Freelance, Shops"
                        value={incSource}
                        onChange={(e) => setIncSource(e.target.value)}
                        className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                      />
                    </div>

                    <div
                      className={
                        accounts.length > 0 ? "grid grid-cols-2 gap-3" : ""
                      }
                    >
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">
                          Amount (NPR)
                        </label>
                        <input
                          type="number"
                          required
                          step="0.01"
                          min="0.01"
                          placeholder="0.00"
                          value={incAmount}
                          onChange={(e) => setIncAmount(e.target.value)}
                          className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
                        />
                      </div>

                      {accounts.length > 0 && (
                        <div>
                          <label className="block text-xs text-muted-foreground mb-1">
                            Deposit To (Optional)
                          </label>
                          <select
                            value={incAccount}
                            onChange={(e) => setIncAccount(e.target.value)}
                            className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
                          >
                            <option value="">
                              Don&apos;t adjust account balance
                            </option>
                            {accounts.map((a) => (
                              <option key={a.account} value={a.account}>
                                {a.account} (<span className="amt">{formatMoney(a.amount, a.currency)}</span>)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </>
                )}

                </div>

                <div className="space-y-2">
                  {error && <p className="text-xs text-destructive">{error}</p>}

                  <button
                    type="submit"
                    disabled={saving || !activeMonth}
                    className="w-full h-11 lg:h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : tab === "expense"
                        ? "Add Expense"
                        : tab === "transfer"
                          ? "Transfer Funds"
                          : "Add Income"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => (isOpen ? handleClose() : setIsOpen(true))}
        aria-label={isOpen ? "Close quick entry" : "Quick add expense, transfer, or income"}
        aria-expanded={isOpen}
        className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6 right-4 lg:right-6 z-50 size-13 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:opacity-90 active:scale-95 transition cursor-pointer"
      >
        <Plus
          className={clsx(
            "size-6 transition-transform duration-200",
            isOpen && "rotate-45",
          )}
        />
      </button>
    </>
  );
}
