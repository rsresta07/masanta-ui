"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { clsx } from "clsx";
import {
  createPlannedCost,
  deletePlannedCost,
  errorMessage,
  payPlannedCost,
  pickCurrentMonth,
  type BudgetMonth,
  type CategoryLook,
  type PlannedCost,
} from "../../api";
import { bucketLabel } from "../../lib/buckets";
import { askConfirm } from "../../lib/confirm";
import { BS_MONTH_NAMES, formatNPR, parseAmount, todayISO } from "../../lib/format";
import { categoryOptions } from "../../lib/look";
import { addMonthsToLabel } from "../../lib/whatif";
import { Card } from "../Card";
import { CategoryIcon } from "../CategoryIcon";
import { Sheet } from "../Sheet";

const field = "w-full h-11 px-3 rounded-md bg-background border border-input text-base lg:text-sm";
const SPENDING = ["Fundamentals", "Fun Bucket"] as const;

/** One-time costs nobody can guess from the past: trips, tax, weddings. They count in the prediction. */
export function PlannedCosts({ plans, months, looks }: { plans: PlannedCost[]; months: BudgetMonth[]; looks: CategoryLook[] }) {
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState<PlannedCost | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries();
  const month = pickCurrentMonth(months);
  if (!month) return null;

  const remove = async (p: PlannedCost) => {
    if (!(await askConfirm(`Remove "${p.name}"?`, { detail: "It will no longer count in the prediction.", action: "Remove" }))) return;
    setError("");
    try {
      await deletePlannedCost(p.id);
      await refresh();
    } catch (e) {
      setError(errorMessage(e, "Could not remove it."));
    }
  };

  return (
    <Card aria-labelledby="planned" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="planned" className="text-base font-bold">
            Planned costs
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">One-time things the forecast can&apos;t guess: a trip, tax, a wedding.</p>
        </div>
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex shrink-0 items-center gap-1.5 h-11 lg:h-10 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 active:scale-95 transition cursor-pointer"
        >
          <Plus className="size-4" />
          Plan
        </button>
      </div>
      {plans.length > 0 && (
        <ul className="grid lg:grid-cols-2 lg:gap-x-10">
          {plans.map((p) => (
            <li key={p.id} className="flex items-center gap-3 min-h-14">
              <CategoryIcon name={p.category} />
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium">{p.name}</p>
                <p className={clsx("text-xs", p.overdue ? "text-warning" : "text-muted-foreground")}>
                  <span className="font-mono">{formatNPR(p.amount)}</span> · {p.overdue ? `${p.month} is over, not counted` : p.month}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPaying(p);
                  setPayOpen(true);
                }}
                className="h-11 lg:h-9 px-4 rounded-full bg-primary/15 text-primary text-sm font-medium hover:opacity-80 active:scale-95 transition cursor-pointer"
              >
                Paid
              </button>
              <button
                type="button"
                onClick={() => void remove(p)}
                aria-label={`Remove ${p.name}`}
                className="-ml-2 -mr-2 flex items-center justify-center size-11 rounded-full text-muted-foreground hover:text-destructive transition cursor-pointer"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Plan a cost">
        <PlanForm current={month.name} months={months} looks={looks} onDone={() => setAdding(false)} refresh={refresh} />
      </Sheet>
      <Sheet open={payOpen} onClose={() => setPayOpen(false)} title={paying?.name ?? ""} subtitle="Adds it to your spending. It won't be expected again.">
        {paying && <PayForm key={paying.id} plan={paying} month={month} onDone={() => setPayOpen(false)} refresh={refresh} />}
      </Sheet>
    </Card>
  );
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 min-w-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function useSave(onDone: () => void, refresh: () => Promise<void>, fallback: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await refresh();
      onDone();
    } catch (e) {
      setError(errorMessage(e, fallback));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, save };
}

function SaveButton({ busy, error, children }: { busy: boolean; error: string; children: ReactNode }) {
  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full h-12 rounded-full bg-primary text-primary-foreground text-base font-bold hover:opacity-90 transition cursor-pointer disabled:opacity-50"
      >
        {busy ? "Saving..." : children}
      </button>
    </>
  );
}

function PlanForm({ current, months, looks, onDone, refresh }: {
  current: string;
  months: BudgetMonth[];
  looks: CategoryLook[];
  onDone: () => void;
  refresh: () => Promise<void>;
}) {
  const choices = Array.from({ length: 13 }, (_, i) => addMonthsToLabel(current, i));
  const options = categoryOptions("expense", looks, months).filter((o) => o.bucket !== "Future You");
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [bucketPick, setBucketPick] = useState("");
  const [when, setWhen] = useState(choices[1]);
  const { busy, error, setError, save } = useSave(onDone, refresh, "Could not save the plan.");
  const known = options.find((o) => o.name.toLowerCase() === category.trim().toLowerCase());
  const bucket = bucketPick || known?.bucket || "Fun Bucket";

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const value = parseAmount(amount);
        if (!(value > 0)) return setError("Enter an amount greater than 0.");
        if (!category.trim()) return setError("Choose a category.");
        const [monthName, year] = when.split(" ");
        void save(() =>
          createPlannedCost({
            name: name.trim(),
            category: known?.name ?? category.trim(),
            bucket,
            amount: value,
            bs_year: Number(year),
            bs_month: BS_MONTH_NAMES.findIndex((m) => m === monthName) + 1,
          }),
        );
      }}
    >
      <Labelled label="What is it?">
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Pokhara trip" className={field} />
      </Labelled>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="About how much (NPR)">
          <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={clsx(field, "font-mono")} />
        </Labelled>
        <Labelled label="When">
          <select value={when} onChange={(e) => setWhen(e.target.value)} className={field}>
            {choices.map((m, i) => (
              <option key={m} value={m}>
                {i === 0 ? `${m} (now)` : m}
              </option>
            ))}
          </select>
        </Labelled>
      </div>
      <Labelled label="Category">
        <input
          type="text"
          list="plan-categories"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setBucketPick("");
          }}
          placeholder="Travel"
          className={field}
        />
        <datalist id="plan-categories">
          {options.map((o) => (
            <option key={o.name} value={o.name} />
          ))}
        </datalist>
      </Labelled>
      <div role="group" aria-label="This counts as" className="space-y-1">
        <p className="text-xs text-muted-foreground">This counts as</p>
        <div className="grid grid-cols-2 gap-1.5">
          {SPENDING.map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={bucket === b}
              onClick={() => setBucketPick(b)}
              className={clsx(
                "h-11 lg:h-10 rounded-full text-sm font-medium transition cursor-pointer",
                bucket === b ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
              )}
            >
              {bucketLabel(b)}
            </button>
          ))}
        </div>
      </div>
      <SaveButton busy={busy} error={error}>
        Add to the plan
      </SaveButton>
    </form>
  );
}

function PayForm({ plan, month, onDone, refresh }: { plan: PlannedCost; month: BudgetMonth; onDone: () => void; refresh: () => Promise<void> }) {
  const [amount, setAmount] = useState(String(plan.amount));
  const [date, setDate] = useState(() => todayISO());
  const [account, setAccount] = useState("");
  const { busy, error, setError, save } = useSave(onDone, refresh, "Could not save it.");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const value = parseAmount(amount);
        if (!(value > 0)) return setError("Enter an amount greater than 0.");
        void save(() => payPlannedCost(plan.id, { amount: value, date, account }));
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="What it cost (NPR)">
          <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={clsx(field, "font-mono")} />
        </Labelled>
        <Labelled label="Paid on">
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </Labelled>
      </div>
      {month.accounts.length > 0 && (
        <Labelled label="Paid from">
          <select value={account} onChange={(e) => setAccount(e.target.value)} className={field}>
            <option value="">No account</option>
            {month.accounts.map((a) => (
              <option key={a.account} value={a.account}>
                {a.account}
              </option>
            ))}
          </select>
        </Labelled>
      )}
      <SaveButton busy={busy} error={error}>
        Mark as paid
      </SaveButton>
    </form>
  );
}
