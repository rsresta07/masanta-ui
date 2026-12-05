"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchAllPages, getSavingsPlans } from "../api";
import { formatNPR } from "../lib/format";
import { SAVINGS_BUCKET } from "../lib/money";

/** Shown under a Future You entry: it is saved, not spent, and may feed a savings goal. */
export function GoalHint({ bucket, category }: { bucket: string; category: string }) {
  const isSaving = bucket === SAVINGS_BUCKET;
  const { data: goals = [] } = useQuery({
    queryKey: ["savings", "all"],
    queryFn: () => fetchAllPages(getSavingsPlans),
    enabled: isSaving,
    retry: false,
  });
  if (!isSaving) return null;
  const goal = goals.find((g) => g.name.toLowerCase() === category.trim().toLowerCase());
  return (
    <p className="text-[11px] text-muted-foreground mt-1">
      {goal ? (
        <>
          Saved, not spent. It adds to your {goal.name} goal (
          <span className="font-mono tabular-nums">
            {formatNPR(goal.collected_total)} of {formatNPR(goal.target_amount)}
          </span>
          ).
        </>
      ) : (
        "Saved, not spent. Name it like a savings goal to add to that goal."
      )}
    </p>
  );
}
