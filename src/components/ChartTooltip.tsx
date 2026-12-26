"use client";

import { parseLabel } from "../lib/bs";
import { formatNPR } from "../lib/format";

interface Item {
  name?: unknown;
  value?: unknown;
  color?: string;
  dataKey?: unknown;
}

/** One tooltip for every chart: the label, then a row per series that has a value. */
export function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: readonly Item[];
  label?: unknown;
}) {
  const rows = (payload ?? []).filter((p) => typeof p.value === "number");
  if (!active || rows.length === 0) return null;
  return (
    <div className="rounded-md border border-border bg-popover text-popover-foreground shadow-md px-3 py-2 text-xs space-y-1">
      <p className="font-medium">{String(label ?? "")}</p>
      {rows.map((r) => (
        <p key={String(r.dataKey ?? r.name)} className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: r.color }} />
          <span className="text-muted-foreground">{String(r.name)}</span>
          <span className="ml-auto pl-3 font-mono font-medium">{formatNPR(Number(r.value))}</span>
        </p>
      ))}
    </div>
  );
}

export const axisTick = { fontSize: 11, fill: "var(--muted-foreground)" };
/** "Mangsir 2083" is too long for an axis; the year is in the tooltip. */
export const shortMonth = (name: string) => name.slice(0, parseLabel(name)?.calendar === "english" ? 3 : 4);
