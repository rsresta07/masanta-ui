"use client";

import { splitExpenses } from "../../lib/money";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ComposedChart,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { BarChart3, TrendingUp } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { ExpenseChart } from "../../components/ExpenseChart";
import {
  getBudgetWorkspace,
  pickCurrentMonth,
  getTransactionTotals,
  getXlsxPrediction,
  type BudgetMonth,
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

type ChartKey =
  | "monthly"
  | "netMargin"
  | "bucketPct"
  | "bucketHistory"
  | "bucketComparison";
type ChartMode = "bar" | "line";

const DEFAULT_CHART_MODES: Record<ChartKey, ChartMode> = {
  monthly: "bar",
  netMargin: "bar",
  bucketPct: "line",
  bucketHistory: "bar",
  bucketComparison: "bar",
};

const STORAGE_KEY = "charts-mode-prefs";

function formatCompactAxis(v: number): string {
  if (Math.abs(v) >= 1000) {
    return `${Math.round(v / 1000)}k`;
  }
  return `${v}`;
}

function ChartModeToggle({
  mode,
  onChange,
}: {
  mode: ChartMode;
  onChange: (next: ChartMode) => void;
}) {
  return (
    <div className="inline-grid grid-cols-2 gap-1 p-0.5 rounded-md bg-muted shrink-0">
      <button
        type="button"
        onClick={() => onChange("bar")}
        className={`flex items-center gap-1 h-8 sm:h-7 px-2.5 sm:px-2 rounded-sm text-xs font-medium transition cursor-pointer ${
          mode === "bar"
            ? "bg-background text-foreground shadow-2xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <BarChart3 className="size-3.5" />
        <span>Bar</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("line")}
        className={`flex items-center gap-1 h-8 sm:h-7 px-2.5 sm:px-2 rounded-sm text-xs font-medium transition cursor-pointer ${
          mode === "line"
            ? "bg-background text-foreground shadow-2xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <TrendingUp className="size-3.5" />
        <span>Line</span>
      </button>
    </div>
  );
}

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

  const { data: transactionTotals = [] } = useQuery({
    queryKey: ["transactions", "totals"],
    queryFn: getTransactionTotals,
    retry: false,
  });

  const months = useMemo(() => workspaceData?.months ?? [], [workspaceData]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [chartModes, setChartModes] = useState<Record<ChartKey, ChartMode>>(
    () => {
      if (typeof window === "undefined") return DEFAULT_CHART_MODES;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return DEFAULT_CHART_MODES;
        return { ...DEFAULT_CHART_MODES, ...JSON.parse(raw) };
      } catch {
        return DEFAULT_CHART_MODES;
      }
    },
  );
  const setModeFor = (key: ChartKey, mode: ChartMode) => {
    setChartModes((prev) => {
      const next = { ...prev, [key]: mode };
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
      }
      return next;
    });
  };
  const activeMonth: BudgetMonth | undefined =
    months.find((m) => m.id === selectedId) ?? pickCurrentMonth(months);
  const pred =
    (workspaceData?.prediction?.months_analyzed ?? 0) > 0
      ? workspaceData?.prediction
      : (xlsxData?.prediction ?? workspaceData?.prediction);

  // Future You is money set aside, so it is "Saved", never part of "Expense".
  const monthlyChartData = useMemo(() => {
    if (months.length > 0) {
      return [...months].reverse().map((m) => {
        const { spent, saved } = splitExpenses(m.expenses ?? []);
        return {
          name: m.name,
          Income: m.total_net_income,
          Expense: spent,
          Saved: saved,
          Budget: m.budget,
          NetMargin: m.total_net_income - spent,
        };
      });
    }
    return [...(xlsxData?.workbook?.months ?? [])].reverse().map((m) => {
      const { spent, saved } = splitExpenses(m.expenses ?? []);
      return {
        name: m.month,
        Income: m.total_net_income,
        Expense: spent,
        Saved: saved,
        Budget: m.budget,
        NetMargin: m.total_net_income - spent,
      };
    });
  }, [months, xlsxData]);

  const bucketPctHistoryData = useMemo(() => {
    const calcRow = (
      name: string,
      expenses: { bucket: string; amount: number }[],
      fundGoal: number,
      funGoal: number,
      futureGoal: number,
      pool: number,
    ) => {
      const sumBucket = (b: string) =>
        expenses.filter((e) => e.bucket === b).reduce((s, e) => s + e.amount, 0);
      // Future You is judged against all the money (income + carry-over); Fundamentals and
      // Fun against the spending they share, so their goals are the ratio of the two percentages.
      const spendSum = fundGoal + funGoal;
      const spend = sumBucket("Fundamentals") + sumBucket("Fun Bucket");
      const pct = (val: number, base: number) =>
        base > 0 ? Math.round((val / base) * 1000) / 10 : 0;
      return {
        name,
        "Fund. Goal": spendSum > 0 ? Math.round((fundGoal / spendSum) * 1000) / 10 : 0,
        "Fund. Actual": pct(sumBucket("Fundamentals"), spend),
        "Fun Goal": spendSum > 0 ? Math.round((funGoal / spendSum) * 1000) / 10 : 0,
        "Fun Actual": pct(sumBucket("Fun Bucket"), spend),
        "Future Goal": futureGoal,
        "Future Actual": pct(sumBucket("Future You"), pool),
      };
    };

    if (months.length > 0) {
      return [...months]
        .reverse()
        .map((m) =>
          calcRow(
            m.name,
            m.expenses ?? [],
            m.goal_fundamentals_pct,
            m.goal_fun_pct,
            m.goal_future_pct,
            m.starting_balance + m.total_net_income,
          ),
        );
    }
    return [...(xlsxData?.workbook?.months ?? [])]
      .reverse()
      .map((m) => calcRow(m.month, m.expenses ?? [], 40, 40, 20, m.starting_balance + m.total_net_income));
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
    // Future You is savings, not spending, so the pie shows only what was spent.
    return BUCKETS.filter((b) => b !== "Future You").map((b) => ({
      name: b,
      value: totals[b] || 0,
    }));
  }, [activeMonth]);

  const savedThisMonth = (activeMonth?.expenses ?? [])
    .filter((e) => e.bucket === "Future You")
    .reduce((sum, e) => sum + e.amount, 0);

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

  const txChartData = useMemo(
    () =>
      transactionTotals.map((t, i) => ({
        name: t.category,
        value: t.total,
        color: CHART_COLORS[i % CHART_COLORS.length],
      })),
    [transactionTotals],
  );

  const actions =
    months.length > 0 ? (
      <select
        value={activeMonth?.id ?? ""}
        onChange={(e) => setSelectedId(e.target.value)}
        className="w-full sm:w-auto h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base sm:text-sm text-foreground"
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
        {/* Monthly Trend Bar / Line Chart */}
        <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-3.5 sm:p-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-medium">
              Monthly Income vs Spending vs Saved vs Budget
            </h2>
            <ChartModeToggle
              mode={chartModes.monthly}
              onChange={(m) => setModeFor("monthly", m)}
            />
          </div>
          <div className="h-60 sm:h-72">
            {monthlyChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No monthly data available yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartModes.monthly === "bar" ? (
                  <BarChart data={monthlyChartData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={40}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={formatCompactAxis}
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
                      dataKey="Saved"
                      fill="var(--chart-4)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="Budget"
                      fill="var(--chart-2)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                ) : (
                  <LineChart data={monthlyChartData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={40}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={formatCompactAxis}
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
                    <Line
                      type="monotone"
                      dataKey="Income"
                      stroke="var(--chart-1)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Expense"
                      stroke="var(--chart-3)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Saved"
                      stroke="var(--chart-4)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Budget"
                      stroke="var(--chart-2)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Net Income, Total Expense & Net Margin (Combo / Line) */}
        <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-3.5 sm:p-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-medium">
              Income, Spending &amp; What Is Left
            </h2>
            <ChartModeToggle
              mode={chartModes.netMargin}
              onChange={(m) => setModeFor("netMargin", m)}
            />
          </div>
          <div className="h-60 sm:h-72">
            {monthlyChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No monthly data available yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartModes.netMargin === "bar" ? (
                  <ComposedChart data={monthlyChartData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={40}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={formatCompactAxis}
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
                      name="Income"
                      fill="var(--chart-1)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="Expense"
                      name="Spending"
                      fill="var(--chart-3)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="NetMargin"
                      name="Left after spending"
                      stroke="var(--chart-4)"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                ) : (
                  <LineChart data={monthlyChartData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={40}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={formatCompactAxis}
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
                    <Line
                      type="monotone"
                      dataKey="Income"
                      name="Income"
                      stroke="var(--chart-1)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Expense"
                      name="Spending"
                      stroke="var(--chart-3)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="NetMargin"
                      name="Left after spending"
                      stroke="var(--chart-4)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Bucket Goal % vs Actual % */}
        <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-3.5 sm:p-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-medium">
              Bucket Goal % vs Actual % Across Months
            </h2>
            <p className="basis-full text-xs text-muted-foreground -mt-1">
              Future You is measured against income plus carry-over. Fundamentals and Fun
              are measured against the spending they share.
            </p>
            <ChartModeToggle
              mode={chartModes.bucketPct}
              onChange={(m) => setModeFor("bucketPct", m)}
            />
          </div>
          <div className="h-60 sm:h-72">
            {bucketPctHistoryData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No bucket percentage data available yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartModes.bucketPct === "bar" ? (
                  <BarChart data={bucketPctHistoryData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={38}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--border)",
                        color: "var(--popover-foreground)",
                        fontSize: "12px",
                      }}
                      formatter={(v: unknown) => `${v}%`}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="Fund. Goal" fill="var(--chart-3)" opacity={0.4} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Fund. Actual" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Fun Goal" fill="var(--chart-4)" opacity={0.4} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Fun Actual" fill="var(--chart-4)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Future Goal" fill="var(--chart-2)" opacity={0.4} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Future Actual" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                ) : (
                  <LineChart data={bucketPctHistoryData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={38}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--border)",
                        color: "var(--popover-foreground)",
                        fontSize: "12px",
                      }}
                      formatter={(v: unknown) => `${v}%`}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      type="monotone"
                      dataKey="Fund. Goal"
                      stroke="var(--chart-3)"
                      strokeDasharray="4 4"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="Fund. Actual"
                      stroke="var(--chart-3)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Fun Goal"
                      stroke="var(--chart-4)"
                      strokeDasharray="4 4"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="Fun Actual"
                      stroke="var(--chart-4)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Future Goal"
                      stroke="var(--chart-2)"
                      strokeDasharray="4 4"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="Future Actual"
                      stroke="var(--chart-2)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Buckets Across All Months (+ Next Month Predicted) */}
        <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-3.5 sm:p-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-medium">
              Buckets Across Past Months &amp; Forecast (Fundamentals vs Fun vs
              Future)
            </h2>
            <ChartModeToggle
              mode={chartModes.bucketHistory}
              onChange={(m) => setModeFor("bucketHistory", m)}
            />
          </div>
          <div className="h-60 sm:h-72">
            {bucketHistoryData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No past monthly bucket data available yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartModes.bucketHistory === "bar" ? (
                  <BarChart data={bucketHistoryData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={40}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={formatCompactAxis}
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
                ) : (
                  <LineChart data={bucketHistoryData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={40}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={formatCompactAxis}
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
                    <Line
                      type="monotone"
                      dataKey="Fundamentals"
                      stroke="var(--chart-1)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Fun Bucket"
                      stroke="var(--chart-2)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Future You"
                      stroke="var(--chart-3)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Buckets: Predicted vs Actual Bar / Line Chart */}
        <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-3.5 sm:p-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-medium">
              Buckets: Predicted vs Actual{" "}
              {activeMonth ? `(${activeMonth.name})` : ""}
            </h2>
            <ChartModeToggle
              mode={chartModes.bucketComparison}
              onChange={(m) => setModeFor("bucketComparison", m)}
            />
          </div>
          <div className="h-60 sm:h-72">
            {bucketComparisonData.every(
              (d) => d.Predicted === 0 && d.Actual === 0,
            ) ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No bucket prediction or actual data available yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartModes.bucketComparison === "bar" ? (
                  <BarChart data={bucketComparisonData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={40}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={formatCompactAxis}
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
                ) : (
                  <LineChart data={bucketComparisonData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      minTickGap={16}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={40}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={formatCompactAxis}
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
                    <Line
                      type="monotone"
                      dataKey="Predicted"
                      stroke="var(--chart-2)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Actual"
                      stroke="var(--chart-1)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Pair of Pie Charts */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-3.5 sm:p-5 overflow-hidden">
            <h2 className="text-base font-medium mb-4">
              Spending Split {activeMonth ? `(${activeMonth.name})` : ""}
            </h2>
            <ExpenseChart data={bucketPieData} />
            <p className="mt-3 text-xs text-muted-foreground">
              Saved in Future You (not spending):{" "}
              <span className="font-mono tabular-nums text-foreground">
                {formatNPR(savedThisMonth)}
              </span>
            </p>
          </div>

          <div className="rounded-lg bg-card text-card-foreground border border-border shadow-sm p-3.5 sm:p-5 overflow-hidden">
            <h2 className="text-base font-medium mb-4">
              Transaction Spending Breakdown
            </h2>
            <ExpenseChart data={txChartData} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
