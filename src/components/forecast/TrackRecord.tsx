"use client";

import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { BudgetPrediction } from "../../api";
import { formatCompact, formatNPR } from "../../lib/format";
import { Card } from "../Card";
import { axisTick, ChartTooltip, shortMonth } from "../ChartTooltip";

/** Past months next to what would have been forecast for them, so people can judge the forecast. */
export function TrackRecord({ pred }: { pred: BudgetPrediction }) {
  const history = pred.history ?? [];
  if (history.length < 2) return null;
  const rows: { month: string; spent: number | null; forecast: number | null }[] = [
    ...history.map((h) => ({ month: h.month, spent: h.spent, forecast: h.predicted })),
    { month: pred.next_month, spent: null, forecast: pred.predicted_total_expense },
  ];

  return (
    <Card aria-labelledby="track-record" className="space-y-4">
      <div>
        <h2 id="track-record" className="text-base font-bold">
          How close has it been?
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          What you spent, next to what the forecast would have said the month before.
        </p>
      </div>
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ backgroundColor: "var(--chart-1)" }} />
          Spent
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: "var(--chart-2)" }} />
          Forecast
        </span>
      </div>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="month" tickFormatter={shortMonth} tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis width={36} tickFormatter={formatCompact} tick={axisTick} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey="spent" name="Spent" fill="var(--chart-1)" maxBarSize={24} radius={[4, 4, 0, 0]} />
            <Line
              dataKey="forecast"
              name="Forecast"
              stroke="var(--chart-2)"
              strokeWidth={2}
              dot={{ r: 4, fill: "var(--chart-2)", stroke: "var(--card)", strokeWidth: 2 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground py-1">See the numbers</summary>
        <table className="w-full mt-2">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="text-left font-normal py-1.5">Month</th>
              <th className="text-right font-normal">Spent</th>
              <th className="text-right font-normal">Forecast</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.month}>
                <td className="py-2">{r.month}</td>
                <td className="text-right font-mono">{r.spent === null ? "–" : formatNPR(r.spent)}</td>
                <td className="text-right font-mono">{r.forecast === null ? "–" : formatNPR(r.forecast)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}
