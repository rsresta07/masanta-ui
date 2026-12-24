import { formatAbout } from "../../lib/format";

/** Where a figure is expected to land: the likely range, the best guess, and what is already spent. */
export function PredictionBar({ low, high, likely, spent = 0, limit = 0 }: {
  low: number;
  high: number;
  likely: number;
  spent?: number;
  limit?: number;
}) {
  // A little air on the right so the end of the range is not glued to the edge.
  const max = Math.max(high, likely, spent, limit, 1) * 1.05;
  const at = (v: number) => `${Math.min(100, Math.max(0, (v / max) * 100))}%`;
  return (
    <div
      role="img"
      aria-label={`Likely ${formatAbout(likely)}, between ${formatAbout(low)} and ${formatAbout(high)}${spent > 0 ? `, ${formatAbout(spent)} spent so far` : ""}${limit > 0 ? `, budget ${formatAbout(limit)}` : ""}`}
      className="relative h-5"
    >
      <div className="absolute inset-x-0 top-1 h-3 rounded-full bg-muted" />
      <div className="absolute top-1 h-3 rounded-full bg-primary/30" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />
      {spent > 0 && <div className="absolute left-0 top-1 h-3 rounded-full bg-primary" style={{ width: at(spent) }} />}
      <div className="absolute top-0 h-5 w-1.5 -translate-x-1/2 rounded-full bg-primary ring-2 ring-card" style={{ left: at(likely) }} />
      {limit > 0 && <div className="absolute -top-0.5 h-6 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: at(limit) }} />}
    </div>
  );
}
