"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getNetWorth } from "../../api";
import { formatCompact, formatNPR } from "../../lib/format";

const axisTick = { fontSize: 10, fill: "var(--muted-foreground)" };

export function NetWorthView() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["networth"],
    queryFn: getNetWorth,
    retry: false,
  });

  if (isLoading) return <div className="h-64 rounded-md bg-muted animate-pulse" />;
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">No months yet. Add one under Budget.</p>;
  }

  const latest = data[data.length - 1];
  const first = data[0];
  const change = latest.net_worth - first.net_worth;
  const rows = data.map((p) => ({
    name: p.month.split(" ")[0],
    Assets: p.assets + (p.unassigned ?? 0) + (p.savings ?? 0) + Math.max(0, p.loans ?? 0),
    Debts: p.liabilities + Math.max(0, -(p.loans ?? 0)),
    "Net worth": p.net_worth,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <p className="text-xs text-muted-foreground">
          Net worth now
          <span
            className={`block text-2xl font-mono tabular-nums font-bold ${latest.net_worth >= 0 ? "text-foreground" : "text-destructive"}`}
          >
            {formatNPR(latest.net_worth)}
          </span>
        </p>
        <p className="text-xs text-muted-foreground">
          In accounts
          <span className="block text-base font-mono tabular-nums font-medium text-foreground">
            {formatNPR(latest.assets)}
          </span>
        </p>
        {(latest.unassigned ?? 0) > 0 && (
          <p className="text-xs text-muted-foreground">
            Not in an account yet
            <span className="block text-base font-mono tabular-nums font-medium text-foreground">
              {formatNPR(latest.unassigned ?? 0)}
            </span>
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Savings goals
          <span className="block text-base font-mono tabular-nums font-medium text-foreground">
            {formatNPR(latest.savings ?? 0)}
          </span>
        </p>
        {(latest.loans ?? 0) !== 0 && (
          <p className="text-xs text-muted-foreground">
            {(latest.loans ?? 0) > 0 ? "Owed to you" : "You owe people"}
            <span className="block text-base font-mono tabular-nums font-medium text-foreground">
              {formatNPR(Math.abs(latest.loans ?? 0))}
            </span>
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Debts
          <span className="block text-base font-mono tabular-nums font-medium text-foreground">
            {formatNPR(latest.liabilities)}
          </span>
        </p>
        {data.length > 1 && (
          <p className="text-xs text-muted-foreground">
            Since {first.month}
            <span
              className={`block text-base font-mono tabular-nums font-medium ${change >= 0 ? "text-primary" : "text-destructive"}`}
            >
              {change >= 0 ? "+" : "-"}
              {formatNPR(Math.abs(change))}
            </span>
          </p>
        )}
      </div>

      <div className="h-64 lg:h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={axisTick} minTickGap={16} axisLine={false} tickLine={false} />
            <YAxis width={44} tick={axisTick} tickFormatter={formatCompact} axisLine={false} tickLine={false} />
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
            <Line type="monotone" dataKey="Assets" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="Debts" stroke="var(--chart-3)" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="Net worth" stroke="var(--chart-2)" strokeWidth={3} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground">
        {(latest.unassigned ?? 0) > 0 && (
          <>
            This month&apos;s sheet holds {formatNPR(latest.unassigned ?? 0)} more than
            your account balances show (for example a salary added without choosing
            an account). It is counted here; set the balances in Settings → Accounts
            to place it.{" "}
          </>
        )}
        </p>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer py-1 hover:text-foreground">How this is worked out</summary>
        <p className="leading-relaxed">
        Net worth is your account balances plus the money collected in your savings
        goals and what people owe you, minus debts and what you borrowed. Each month shows what the goals held then, rebuilt from the deposits recorded
        since (new deposits, recurring deposits and edits on the Goals page). Before
        deposits were recorded, earlier months show today&apos;s goal total. Accounts are counted
        without the money they keep for goals, so nothing is counted twice.
        Assets are the account balances recorded in each month. Balances held in
        other currencies are valued at today&apos;s exchange rate for every month, since
        past rates are not kept. Debts come from the Debts tab and count from the
        month you added or last updated them.
        </p>
      </details>
      {data.some((p) => p.unconverted) && (
        <p role="alert" className="text-xs text-destructive">
          An account is in a currency with no exchange rate yet, so it is left out. Open
          Settings → Accounts and refresh the rates.
        </p>
      )}
    </div>
  );
}
