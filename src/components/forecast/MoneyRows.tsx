import { clsx } from "clsx";
import { formatAbout, formatNPR } from "../../lib/format";

export interface MoneyRow {
  label: string;
  hint?: string;
  value: number;
}

/** A short sum people can check in their head: what comes in, what goes out, what is left. */
export function MoneyRows({ rows, total, exact }: {
  rows: MoneyRow[];
  total: MoneyRow;
  /** Things that happened are shown to the rupee; guesses are rounded. */
  exact?: boolean;
}) {
  const format = exact ? formatNPR : formatAbout;
  return (
    <dl className="text-sm">
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline justify-between gap-3 py-1.5">
          <dt className="text-muted-foreground">
            {r.label}
            {r.hint && <span className="block text-xs">{r.hint}</span>}
          </dt>
          <dd className="font-mono font-medium whitespace-nowrap">
            {r.value < 0 ? "− " : ""}
            {format(Math.abs(r.value))}
          </dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-3 pt-2.5 mt-1.5 border-t border-border">
        <dt className="font-medium">{total.label}</dt>
        <dd className={clsx("font-mono text-lg font-bold whitespace-nowrap", total.value >= 0 ? "text-primary" : "text-destructive")}>
          {total.value < 0 ? "− " : ""}
          {format(Math.abs(total.value))}
        </dd>
      </div>
    </dl>
  );
}
