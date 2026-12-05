"use client";

import { useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { formatNPR } from "../lib/format";

interface ChartData {
  name: string;
  value: number;
  color?: string;
}

const PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--primary)",
];

/**
 * Donut with a readable legend underneath. Many categories would never fit
 * in recharts' own legend, so the largest `maxSlices` are shown and the rest
 * are rolled into "Other"; every row shows its share and amount.
 */
export function ExpenseChart({
  data,
  maxSlices = 6,
}: {
  data: ChartData[];
  maxSlices?: number;
}) {
  const { slices, total } = useMemo(() => {
    const positive = (data ?? [])
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
    const head = positive.slice(0, maxSlices);
    const rest = positive.slice(maxSlices);
    const rows = head.map((d, i) => ({
      name: d.name,
      value: d.value,
      color: PALETTE[i % PALETTE.length],
    }));
    if (rest.length > 0) {
      rows.push({
        name: `Other (${rest.length})`,
        value: rest.reduce((s, d) => s + d.value, 0),
        color: "var(--muted-foreground)",
      });
    }
    return { slices: rows, total: rows.reduce((s, d) => s + d.value, 0) };
  }, [data, maxSlices]);

  if (slices.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
        No spending data available
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
      <div className="relative h-52 w-full sm:w-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={slices.length > 1 ? 2 : 0}
              stroke="none"
            >
              {slices.map((s, i) => (
                <Cell key={i} fill={s.color} />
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
              itemStyle={{ color: "var(--popover-foreground)" }}
              formatter={(v: unknown) => formatNPR(Number(v))}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-muted-foreground">Total</span>
          <span className="text-sm font-mono tabular-nums font-bold text-foreground">
            {formatNPR(total)}
          </span>
        </div>
      </div>

      <ul className="min-w-0 flex-1 divide-y divide-border text-sm">
        {slices.map((s, i) => (
          <li key={i} className="flex items-center gap-2.5 py-1.5">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: s.color }}
            />
            <span className="min-w-0 flex-1 truncate text-foreground" title={s.name}>
              {s.name}
            </span>
            <span className="w-11 text-right text-xs tabular-nums text-muted-foreground">
              {total > 0 ? Math.round((s.value / total) * 100) : 0}%
            </span>
            <span className="w-24 text-right font-mono tabular-nums text-foreground">
              {formatNPR(s.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
