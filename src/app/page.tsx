"use client";

import { bucketTargets } from "../lib/buckets";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  FileSpreadsheet,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { TransactionModal } from "../components/TransactionModal";
import { UploadModal } from "../components/UploadModal";
import {
  getBudgetWorkspace,
  getXlsxPrediction,
  importWorkbookToDB,
  pickCurrentMonth,
  uploadStatement,
  type ImportMapping,
} from "../api";
import { formatNPR } from "../lib/format";

export default function PredictionPage() {
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);

  const { data: workspaceData, isLoading: workspaceLoading } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });

  // The forecast comes from the months you track. The sample workbook file is only a fallback
  // for a brand-new account with nothing recorded yet.
  const hasTrackedData = (workspaceData?.prediction?.months_analyzed ?? 0) > 0;
  const { data: xlsxData, isLoading: xlsxLoading } = useQuery({
    queryKey: ["xlsx-prediction"],
    queryFn: getXlsxPrediction,
    enabled: !workspaceLoading && !hasTrackedData,
    retry: false,
  });

  const pred = hasTrackedData
    ? workspaceData?.prediction
    : (xlsxData?.prediction ?? workspaceData?.prediction);
  // Future You is money set aside, so it is listed apart from the spending forecast.
  const spendCategories = (pred?.category_predictions ?? []).filter(
    (c) => c.bucket !== "Future You",
  );
  const savingCategories = (pred?.category_predictions ?? []).filter(
    (c) => c.bucket === "Future You",
  );
  const activeGoals = pickCurrentMonth(workspaceData?.months ?? []);
  const goalPctFor = (bucket: string, fallback: number) => {
    if (!activeGoals) return fallback;
    if (bucket === "Fundamentals") return activeGoals.goal_fundamentals_pct;
    if (bucket === "Fun Bucket") return activeGoals.goal_fun_pct;
    if (bucket === "Future You") return activeGoals.goal_future_pct;
    return fallback;
  };
  const splitLabel = activeGoals
    ? `${activeGoals.goal_fundamentals_pct} / ${activeGoals.goal_fun_pct} / ${activeGoals.goal_future_pct}`
    : "40 / 40 / 20";

  const handleUpload = async (file: File, mapping?: ImportMapping) => {
    setStatusMessage(null);
    if (file.name.toLowerCase().endsWith(".csv")) {
      const res = await uploadStatement(file, mapping);
      await queryClient.invalidateQueries({ queryKey: ["transactions"] });
      return res;
    }
    const res = await importWorkbookToDB(file);
    setStatusMessage(
      `Imported ${res.months_imported ?? 0} months and ${res.plans_imported ?? 0} savings goals.`,
    );
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["xlsx-prediction"] }),
      queryClient.invalidateQueries({ queryKey: ["budget-workspace"] }),
      queryClient.invalidateQueries({ queryKey: ["transactions"] }),
    ]);
  };

  const actions = (
    <>
      <button
        type="button"
        onClick={() => setIsImportOpen(true)}
        className="flex items-center gap-2 h-11 lg:h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
      >
        <FileSpreadsheet className="size-4" />
        <span>Import CSV / XLSX</span>
      </button>
      <button
        type="button"
        onClick={() => setIsAddOpen(true)}
        className="flex items-center gap-2 h-11 lg:h-9 px-3.5 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
      >
        <Plus className="size-4" />
        <span>Add Transaction</span>
      </button>
    </>
  );

  return (
    <AppShell
      title="Next-Month Prediction"
      subtitle={
        pred
          ? `${pred.months_analyzed} months analyzed • Forecast: ${pred.next_month}`
          : "Weighted moving-average budget forecast"
      }
      actions={actions}
    >
      <div className="space-y-8">
        {statusMessage && (
          <p className="text-xs text-primary">{statusMessage}</p>
        )}

        {(workspaceLoading || xlsxLoading) && !pred ? (
          <div className="space-y-4">
            <div className="h-16 w-full rounded-md bg-muted animate-pulse" />
            <div className="h-64 w-full rounded-md bg-muted animate-pulse" />
          </div>
        ) : pred ? (
          <>
            {/* Inline Forecast Metrics Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-3 gap-6 pb-6 border-b border-border">
              <div>
                <p className="text-xs text-muted-foreground">
                  Predicted Expense
                </p>
                <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
                  {formatNPR(pred.predicted_total_expense)}
                </p>
                {(pred.high_total_expense ?? 0) > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Likely{" "}
                    <span className="font-mono tabular-nums">
                      {formatNPR(pred.low_total_expense ?? 0)} to{" "}
                      {formatNPR(pred.high_total_expense ?? 0)}
                    </span>
                    {typeof pred.accuracy_pct === "number"
                      ? ` · past forecasts ${Math.round(pred.accuracy_pct)}% accurate`
                      : " · too few months to measure accuracy"}
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Recommended Budget
                </p>
                <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-primary mt-1">
                  {formatNPR(pred.recommended_budget)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Projected Savings
                </p>
                <p
                  className={`text-xl lg:text-2xl font-mono tabular-nums font-bold mt-1 ${
                    pred.projected_savings >= 0
                      ? "text-primary"
                      : "text-destructive"
                  }`}
                >
                  {formatNPR(pred.projected_savings)}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Typical income minus Fundamentals and Fun. Future You is what you set aside.
                </p>
              </div>
            </section>

            {/* Unified Bucket Targets & Next-Month Forecast */}
            <section className="space-y-4 pb-6 border-b border-border">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Bucket Targets &amp; Forecast ({splitLabel})
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {activeGoals
                    ? `Future You is a share of income plus carry-over; Fundamentals and Fun split the budget. This month (${activeGoals.name}) actual vs target • Next month (${pred.next_month}) forecast`
                    : `Target shares of your income vs predicted ${pred.next_month}`}
                </p>
              </div>

              {(pred.bucket_breakdown ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No bucket data yet. Import a workbook or add a Nepali month.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {(pred.bucket_breakdown ?? []).map((b) => {
                    const goalPct = goalPctFor(b.bucket, b.recommended_pct);
                    // Future You is a share of all the money (income + carry-over). Fundamentals and
                    // Fun split the spending budget between them in the ratio of their percentages.
                    const isSaving = b.bucket === "Future You";
                    const spendPctSum =
                      goalPctFor("Fundamentals", 40) + goalPctFor("Fun Bucket", 40);
                    const spendShare =
                      spendPctSum > 0 ? goalPct / spendPctSum : 0;
                    const typicalIncome = pred.average_monthly_income;
                    const predTargetAmt = isSaving
                      ? (typicalIncome * goalPct) / 100
                      : (pred.recommended_budget * spendShare);
                    const curTargetAmt = activeGoals
                      ? (bucketTargets(activeGoals).find((x) => x.bucket === b.bucket)
                          ?.target ?? 0)
                      : predTargetAmt;
                    const spendForecast = (pred.bucket_breakdown ?? [])
                      .filter((x) => x.bucket !== "Future You")
                      .reduce((sum, x) => sum + x.predicted_amount, 0);
                    const predShare = isSaving
                      ? b.predicted_pct
                      : spendForecast > 0
                        ? Math.round((b.predicted_amount / spendForecast) * 10000) / 100
                        : 0;
                    const curSpentAmt = activeGoals
                      ? (activeGoals.expenses ?? [])
                          .filter((e) => e.bucket === b.bucket)
                          .reduce((s, e) => s + e.amount, 0)
                      : 0;
                    const barPct =
                      curTargetAmt > 0
                        ? Math.min(
                            100,
                            Math.round((curSpentAmt / curTargetAmt) * 100),
                          )
                        : Math.min(100, predShare);

                    return (
                      <div key={b.bucket} className="space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-medium text-foreground">
                            {b.bucket} ({goalPct}%)
                            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                              {isSaving
                                ? "of income"
                                : `${Math.round(spendShare * 100)}% of budget`}
                            </span>
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            Pred {predShare}% of {isSaving ? "income" : "budget"}
                          </span>
                        </div>

                        {activeGoals ? (
                          <div className="flex items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
                            <span className="text-foreground font-medium">
                              {formatNPR(curSpentAmt)}
                            </span>
                            <span className="text-muted-foreground">
                              / {formatNPR(curTargetAmt)} ({activeGoals.name})
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs font-mono tabular-nums text-muted-foreground">
                            Target: {formatNPR(predTargetAmt)}
                          </p>
                        )}

                        <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              activeGoals &&
                              curTargetAmt > 0 &&
                              curSpentAmt > curTargetAmt
                                ? "bg-destructive"
                                : "bg-primary"
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>

                        <p className="text-xs font-mono tabular-nums text-muted-foreground">
                          Next month ({pred.next_month}):{" "}
                          <span className="text-primary font-medium">
                            {formatNPR(b.predicted_amount)}
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Full Category Predictions */}
            <section className="space-y-3">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Spending Forecast ({pred.next_month})
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Next-month forecast for {pred.next_month} • Weighted moving
                  average vs last month
                </p>
              </div>

              {spendCategories.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3">
                  No category predictions yet.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-border">
                    {(showAllCategories
                      ? spendCategories
                      : spendCategories.slice(0, 5)
                    ).map((cat) => (
                      <div
                        key={`${cat.bucket}-${cat.category}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between py-3 gap-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">
                            {cat.category}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {cat.bucket}
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-6">
                          <div className="text-left sm:text-right">
                            <p className="text-[11px] text-muted-foreground">
                              Last / Avg
                            </p>
                            <p className="text-xs font-mono tabular-nums text-muted-foreground">
                              {formatNPR(cat.last_month_amount)} /{" "}
                              {formatNPR(cat.average_amount)}
                            </p>
                            {cat.confidence && (
                              <p
                                className="text-[11px] text-muted-foreground"
                                title={`Forecast by ${cat.method ?? "recent average"}. Likely ${formatNPR(cat.low ?? 0)} to ${formatNPR(cat.high ?? 0)}.`}
                              >
                                {cat.confidence} confidence
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-mono tabular-nums font-bold text-foreground">
                              {formatNPR(cat.predicted_amount)}
                            </span>
                            {cat.trend === "up" && (
                              <TrendingUp className="size-4 text-destructive" />
                            )}
                            {cat.trend === "down" && (
                              <TrendingDown className="size-4 text-primary" />
                            )}
                            {cat.trend === "stable" && (
                              <Minus className="size-4 text-muted-foreground" />
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {spendCategories.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCategories((s) => !s)}
                      className="h-9 px-3.5 rounded-md bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-90 transition cursor-pointer"
                    >
                      {showAllCategories
                        ? "Show less"
                        : `See more (${spendCategories.length - 5} more)`}
                    </button>
                  )}
                </>
              )}
            </section>

            {savingCategories.length > 0 && (
              <section className="space-y-3 pt-6 border-t border-border">
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    Set aside for savings ({pred.next_month})
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Your Future You deposits. They are saved, not spent, so they
                    are not in Predicted Expense.
                  </p>
                </div>
                <div className="divide-y divide-border">
                  {savingCategories.map((cat) => (
                    <div
                      key={`${cat.bucket}-${cat.category}`}
                      className="flex items-center justify-between py-2.5 gap-3 text-sm"
                    >
                      <span className="font-medium text-foreground min-w-0 truncate">
                        {cat.category}
                      </span>
                      <span className="flex items-baseline gap-3 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-muted-foreground">
                          last {formatNPR(cat.last_month_amount)}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-primary">
                          {formatNPR(cat.predicted_amount)}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Total {formatNPR(pred.predicted_savings ?? 0)} a month at your
                  recent pace.
                </p>
              </section>
            )}
          </>
        ) : (
          <div className="py-12 space-y-3">
            <h2 className="text-base font-bold text-foreground">
              No forecast data yet
            </h2>
            <p className="text-sm text-muted-foreground max-w-md">
              Import your <code className="font-mono">Budget Tracking.xlsx</code>{" "}
              workbook above or add monthly expenses in the Workbook page.
            </p>
          </div>
        )}
      </div>

      <TransactionModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
      />
      <UploadModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onUpload={handleUpload}
      />
    </AppShell>
  );
}
