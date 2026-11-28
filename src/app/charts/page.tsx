"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { AppShell } from "../../components/AppShell";
import { ExpenseChart } from "../../components/ExpenseChart";
import {
  getBudgetWorkspace,
  getTransactions,
  getXlsxPrediction,
  type BudgetMonth,
  type Transaction,
} from "../../api";
import { formatNPR } from "../../lib/format";

const BUCKETS = ["Fundamentals", "Fun Bucket", "Future You"] as const;
const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export default function ChartsPage() {
  const { data: workspaceData } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });

  const { data: xlsxData } = useQuery({
    queryKey: ["xlsx-prediction"],
    queryFn: getXlsxPrediction,
    retry: false,
  });

  const { data: transactions = [] } = useQuery<Transaction[]>({
    queryKey: ["transactions"],
    queryFn: getTransactions,
    retry: false,
  });

  const months = useMemo(() => workspaceData?.months ?? [], [workspaceData]);
  const [selectedId, setSelectedId] = useState<string>("");
  const activeMonth: BudgetMonth | undefined =
    months.find((m) => m.id === selectedId) ?? months[0];
  const pred = xlsxData?.prediction ?? workspaceData?.prediction;

  const monthlyChartData = useMemo(() => {
    if (months.length > 0) {
      return [...months].reverse().map((m) => ({
        name: m.name,
        Income: m.total_net_income,
        Expense: (m.expenses ?? []).reduce((s, e) => s + e.amount, 0),
        Budget: m.budget,
      }));
    }
    return [...(xlsxData?.workbook?.months ?? [])].reverse().map((m) => ({
      name: m.month,
      Income: m.total_net_income,
      Expense: m.total_expense,
      Budget: m.budget,
    }));
  }, [months, xlsxData]);

  const bucketPieData = useMemo(() => {
    if (!activeMonth) return [];
    const totals: Record<string, number> = {
      Fundamentals: 0,
      "Fun Bucket": 0,
      "Future You": 0,
    };
    (activeMonth.expenses ?? []).forEach((e) => {
      totals[e.bucket] = (totals[e.bucket] || 0) + e.amount;
    });
    return BUCKETS.map((b) => ({ name: b, value: totals[b] || 0 }));
  }, [activeMonth]);

  const bucketHistoryData = useMemo(() => {
    const bucketSum = (
      expenses: { bucket: string; amount: number }[],
      bucket: string,
    ) =>
      expenses
        .filter((e) => e.bucket === bucket)
        .reduce((s, e) => s + e.amount, 0);

    const rows =
      months.length > 0
        ? [...months].reverse().map((m) => ({
            name: m.name,
            Fundamentals: bucketSum(m.expenses ?? [], "Fundamentals"),
            "Fun Bucket": bucketSum(m.expenses ?? [], "Fun Bucket"),
            "Future You": bucketSum(m.expenses ?? [], "Future You"),
          }))
        : [...(xlsxData?.workbook?.months ?? [])].reverse().map((m) => ({
            name: m.month,
            Fundamentals: bucketSum(m.expenses ?? [], "Fundamentals"),
            "Fun Bucket": bucketSum(m.expenses ?? [], "Fun Bucket"),
            "Future You": bucketSum(m.expenses ?? [], "Future You"),
          }));

    if (pred && (pred.bucket_breakdown ?? []).length > 0) {
      const getPred = (b: string) =>
        (pred.bucket_breakdown ?? []).find((x) => x.bucket === b)
          ?.predicted_amount ?? 0;
      rows.push({
        name: `${pred.next_month} (Pred)`,
        Fundamentals: getPred("Fundamentals"),
        "Fun Bucket": getPred("Fun Bucket"),
        "Future You": getPred("Future You"),
      });
    }

    return rows;
  }, [months, xlsxData, pred]);

  const bucketComparisonData = useMemo(
    () =>
      BUCKETS.map((bucket) => {
        const actual = (activeMonth?.expenses ?? [])
          .filter((e) => e.bucket === bucket)
          .reduce((s, e) => s + e.amount, 0);
        const predicted =
          (pred?.bucket_breakdown ?? []).find((b) => b.bucket === bucket)
            ?.predicted_amount ?? 0;
        return {
          name: bucket,
          Predicted: predicted,
          Actual: actual,
        };
      }),
    [activeMonth, pred],
  );

  const txChartData = useMemo(() => {
    const totals: Record<string, number> = {};
    transactions.forEach((tx) => {
      totals[tx.category_name] = (totals[tx.category_name] || 0) + tx.amount;
    });
    return Object.entries(totals).map(([name, value], i) => ({
      name,
      value,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }));
  }, [transactions]);

  const actions =
    months.length > 0 ? (
      <select
        value={activeMonth?.id ?? ""}
        onChange={(e) => setSelectedId(e.target.value)}
        className="h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-sm text-foreground"
      >
        {months.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    ) : undefined;

  return (
    <AppShell
      title="Charts & Analytics"
      subtitle="Income, budget, bucket allocation, and category spending"
      actions={actions}
    >
      <div className="space-y-6">
        {/* Monthly Trend Bar Chart */}
        <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-5">
          <h2 className="text-base font-medium mb-4">
            Monthly Income vs Expense vs Budget
          </h2>
          <div className="h-72">
            {monthlyChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No monthly data available yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChartData}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderRadius: "var(--radius)",
                      border: "1px solid var(--border)",
                      color: "var(--popover-foreground)",
                      fontSize: "12px",
                    }}
                    formatter={(v: unknown) => formatNPR(Number(v))}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="Income"
                    fill="var(--chart-1)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Expense"
                    fill="var(--chart-3)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Budget"
                    fill="var(--chart-2)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Buckets Across All Months (+ Next Month Predicted) */}
        <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-5">
          <h2 className="text-base font-medium mb-4">
            Buckets Across Past Months &amp; Forecast (Fundamentals vs Fun vs
            Future)
          </h2>
          <div className="h-72">
            {bucketHistoryData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No past monthly bucket data available yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bucketHistoryData}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderRadius: "var(--radius)",
                      border: "1px solid var(--border)",
                      color: "var(--popover-foreground)",
                      fontSize: "12px",
                    }}
                    formatter={(v: unknown) => formatNPR(Number(v))}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="Fundamentals"
                    fill="var(--chart-1)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Fun Bucket"
                    fill="var(--chart-2)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Future You"
                    fill="var(--chart-3)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Buckets: Predicted vs Actual Bar Chart */}
        <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-5">
          <h2 className="text-base font-medium mb-4">
            Buckets: Predicted vs Actual{" "}
            {activeMonth ? `(${activeMonth.name})` : ""}
          </h2>
          <div className="h-72">
            {bucketComparisonData.every(
              (d) => d.Predicted === 0 && d.Actual === 0,
            ) ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No bucket prediction or actual data available yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bucketComparisonData}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderRadius: "var(--radius)",
                      border: "1px solid var(--border)",
                      color: "var(--popover-foreground)",
                      fontSize: "12px",
                    }}
                    formatter={(v: unknown) => formatNPR(Number(v))}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="Predicted"
                    fill="var(--chart-2)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Actual"
                    fill="var(--chart-1)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Pair of Pie Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-5">
            <h2 className="text-base font-medium mb-4">
              Bucket Distribution {activeMonth ? `(${activeMonth.name})` : ""}
            </h2>
            <div className="h-72">
              {bucketPieData.every((d) => d.value === 0) ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No bucket expenses recorded for this month
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={bucketPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="48%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {bucketPieData.map((_, i) => (
                        <Cell
                          key={i}
                          fill={CHART_COLORS[i % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--border)",
                        color: "var(--popover-foreground)",
                        fontSize: "12px",
                      }}
                      formatter={(v: unknown) => formatNPR(Number(v))}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-5">
            <h2 className="text-base font-medium mb-4">
              Transaction Spending Breakdown
            </h2>
            <div className="h-72">
              <ExpenseChart data={txChartData} />
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
