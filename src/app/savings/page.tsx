"use client";

import { Card } from "../../components/Card";
import { goalOutlook } from "../../lib/whatif";
import { MoveMoneyModal } from "../../components/MoveMoneyModal";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Target, Plus, Pencil, Trash2 } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import {
  deleteSavingsPlan,
  getBudgetWorkspace,
  pickCurrentMonth,
  getSavingsPlans,
  upsertSavingsPlan,
  type SavingsPlanItem,
} from "../../api";
import { Pagination } from "../../components/Pagination";
import { Sheet } from "../../components/Sheet";
import { askConfirm } from "../../lib/confirm";
import { formatNPR } from "../../lib/format";
import { useInfiniteList } from "../../lib/useInfiniteList";

const SAVING_TYPES = [
  "Need",
  "Want",
  "Emergency",
  "Investment",
  "Education",
  "Travel",
];

export default function SavingsPage() {
  const queryClient = useQueryClient();

  const {
    items: plan,
    total: planTotal,
    summary: planSummary,
    isLoading: planLoading,
    hasMore: planHasMore,
    isFetchingMore: planFetchingMore,
    fetchMore: fetchMorePlan,
  } = useInfiniteList(["savings"], getSavingsPlans);

  const { data: workspace } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });
  const currentLabel = pickCurrentMonth(workspace?.months ?? [])?.name ?? "";

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [goalType, setGoalType] = useState("Need");
  const [customType, setCustomType] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [collectedTotal, setCollectedTotal] = useState("");
  const [moveGoal, setMoveGoal] = useState<SavingsPlanItem | null>(null);
  const [remarks, setRemarks] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  const totalSaved = planSummary?.total_saved ?? 0;
  const totalTarget = planSummary?.total_target ?? 0;
  const overallPct =
    totalTarget > 0
      ? Math.min(100, Math.round((totalSaved / totalTarget) * 100))
      : 0;

  const openAddModal = () => {
    setGoalName("");
    setGoalType("Need");
    setCustomType("");
    setTargetAmount("");
    setCollectedTotal("");
    setRemarks("");
    setTargetDate("");
    setIsModalOpen(true);
  };

  const openEditModal = (item: SavingsPlanItem) => {
    setGoalName(item.name);
    if (SAVING_TYPES.includes(item.type)) {
      setGoalType(item.type);
      setCustomType("");
    } else {
      setGoalType("Custom");
      setCustomType(item.type);
    }
    setTargetAmount(String(item.target_amount));
    setCollectedTotal(String(item.collected_total));
    setRemarks(item.remarks ?? "");
    setTargetDate(item.target_date ?? "");
    setIsModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedType =
      goalType === "Custom" ? customType.trim() || "Need" : goalType;
    if (!goalName.trim()) return;
    setSaving(true);
    setActionError("");
    try {
      await upsertSavingsPlan({
        name: goalName.trim(),
        type: resolvedType,
        target_amount: parseFloat(targetAmount) || 0,
        collected_total: parseFloat(collectedTotal) || 0,
        remarks: remarks.trim(),
        target_date: targetDate,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["savings"] }),
        queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
      ]);
      setIsModalOpen(false);
    } catch {
      setActionError(
        "Could not save savings goal. Is the API server updated and running?",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGoal = async (name: string) => {
    if (!(await askConfirm(`Delete savings goal "${name}"?`))) return;
    setActionError("");
    try {
      await deleteSavingsPlan(name);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["savings"] }),
        queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
      ]);
    } catch {
      setActionError(
        "Could not delete savings goal. Restart the API server if you haven't yet.",
      );
    }
  };

  const actions = (
    <button
      type="button"
      onClick={openAddModal}
      className="flex items-center gap-2 h-11 lg:h-9 px-3.5 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
    >
      <Plus className="size-4" />
      <span>Add goal</span>
    </button>
  );

  return (
    <AppShell
      title="Goals"
      subtitle="What you are saving for, and when you will get there"
      actions={actions}
    >
      {planLoading ? (
        <div className="space-y-4">
          <div className="h-16 rounded-md bg-muted animate-pulse" />
          <div className="h-64 rounded-md bg-muted animate-pulse" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Inline Summary Strip */}
          <Card className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-muted-foreground">Saved so far</p>
              <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-primary mt-1">
                {formatNPR(totalSaved)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">You want</p>
              <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
                {formatNPR(totalTarget)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Progress</p>
              <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
                {overallPct}%
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Goals</p>
              <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
                {planTotal}
              </p>
            </div>
          </Card>

          {/* Savings Plan Progress */}
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Target className="size-4 text-primary" />
              <span>Savings Goals</span>
            </h2>

            {actionError && (
              <p className="text-xs text-destructive">{actionError}</p>
            )}

            {planTotal === 0 ? (
              <p className="text-sm text-muted-foreground">
                No savings goals yet. Click &quot;Add goal&quot; above to
                create one.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {plan.map((item) => {
                  const pct =
                    item.target_amount > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (item.collected_total / item.target_amount) * 100,
                          ),
                        )
                      : 100;
                  return (
                    <div key={item.name} className="py-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <span className="font-medium text-foreground">
                            {item.name}
                          </span>
                          <span className="ml-2 text-xs text-muted-foreground">
                            {item.type}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono tabular-nums text-xs text-muted-foreground">
                            {formatNPR(item.collected_total)} /{" "}
                            {formatNPR(item.target_amount)} ({pct}%)
                          </span>
                          <button
                            type="button"
                            onClick={() => setMoveGoal(item)}
                            aria-label={`Move money to or from ${item.name}`}
                            title="Move money between an account and this goal"
                            className="flex items-center justify-center min-h-8 min-w-8 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                          >
                            <ArrowLeftRight className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit ${item.name}`}
                            className="flex items-center justify-center min-h-8 min-w-8 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGoal(item.name)}
                            aria-label={`Delete ${item.name}`}
                            className="flex items-center justify-center min-h-8 min-w-8 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {(() => {
                        const o = goalOutlook(item, currentLabel);
                        if (o.remaining <= 0) {
                          return <p className="text-xs text-primary">Goal reached.</p>;
                        }
                        return (
                          <div className="text-xs text-muted-foreground space-y-0.5">
                            <p>
                              {o.months === null ? (
                                "No deposits in recent months, so there is no finish date yet."
                              ) : (
                                <>
                                  At{" "}
                                  <span className="font-mono tabular-nums">
                                    {formatNPR(item.monthly_pace ?? 0)}
                                  </span>{" "}
                                  a month you finish in {o.months} {o.months === 1 ? "month" : "months"}
                                  {o.finishLabel ? ` (${o.finishLabel})` : ""}.
                                </>
                              )}
                            </p>
                            {o.neededPerMonth !== null && (
                              <p className={o.onTrack ? "text-primary" : "text-destructive"}>
                                To finish by {item.target_date} you need{" "}
                                <span className="font-mono tabular-nums">
                                  {formatNPR(o.neededPerMonth)}
                                </span>{" "}
                                a month
                                {o.onTrack ? ": you are on track." : o.monthsToDate === 0 ? ": that date has passed." : "."}
                              </p>
                            )}
                          </div>
                        );
                      })()}
                      {item.remarks && (
                        <p className="text-xs text-muted-foreground">
                          {item.remarks}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <Pagination
              mode="infinite"
              hasMore={planHasMore}
              isFetchingNextPage={planFetchingMore}
              onLoadMore={fetchMorePlan}
              loadedCount={plan.length}
              totalCount={planTotal}
              itemLabel="goals"
            />
          </Card>
        </div>
      )}

      {/* Adaptive Add / Edit Savings Goal Dialog / Bottom Sheet */}
      <Sheet open={isModalOpen} onClose={() => setIsModalOpen(false)} title="Savings goal" subtitle="What it is for, how much you need, and how much you have.">
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="block text-xs text-muted-foreground mb-1">
              Goal Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Emergency Fund"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">
              Saving Type
            </label>
            <select
              value={goalType}
              onChange={(e) => setGoalType(e.target.value)}
              className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
            >
              {SAVING_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              <option value="Custom">Custom type...</option>
            </select>
          </div>

          {goalType === "Custom" && (
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Custom Saving Type
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Retirement, Bike, Wedding"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Target Amount (NPR)
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                placeholder="100000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Current Amount (NPR)
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                placeholder="25000"
                value={collectedTotal}
                onChange={(e) => setCollectedTotal(e.target.value)}
                className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">
              Finish by (optional)
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">
              Remarks (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. 6 months living expenses"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-11 lg:h-10 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Savings Goal"}
          </button>
        </form>
      </Sheet>
      <MoveMoneyModal goal={moveGoal} onClose={() => setMoveGoal(null)} />
    </AppShell>
  );
}
