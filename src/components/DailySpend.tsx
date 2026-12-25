import type { Outlook } from "../api";
import { dailyParts } from "../lib/forecast";
import { formatNPR } from "../lib/format";

/** What can be spent each day, from the money in the accounts and from the budget side by side. */
export function DailySpend({ outlook: o, left }: { outlook: Outlook; left: number }) {
  const { accounts, budget } = dailyParts(o, left);
  const planned = o.planned ?? 0;
  const kept = [o.kept_back > 0 && `${formatNPR(o.kept_back)} for savings`, planned > 0 && `${formatNPR(planned)} for planned costs`].filter(Boolean).join(" and ");
  const parts = [{ label: "From your accounts", ...accounts }, ...(budget ? [{ label: "From your budget", ...budget }] : [])];
  return (
    <div className="rounded-xl bg-primary/10 px-4 py-3 space-y-2">
      <p className="text-sm">You can spend each day</p>
      <dl className="grid grid-cols-2 gap-3">
        {parts.map((p) => (
          <div key={p.label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{p.label}</dt>
            <dd className="amt text-lg font-bold">{formatNPR(p.perDay)}</dd>
            <dd className="amt text-xs text-muted-foreground">{formatNPR(p.left)} left</dd>
          </div>
        ))}
      </dl>
      {kept && <p className="amt text-xs text-muted-foreground">After keeping {kept}.</p>}
    </div>
  );
}
