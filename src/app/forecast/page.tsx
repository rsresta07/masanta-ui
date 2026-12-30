"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { errorMessage, getBudgetWorkspace } from "../../api";
import { AppShell } from "../../components/AppShell";
import { CategoryForecast } from "../../components/forecast/CategoryForecast";
import { keepMonthView, lastMonthView, type MonthView } from "../../lib/monthView";

/** Every category of the prediction, for this month or the next. Opened from Home. */
export default function ForecastPage() {
  const [view, setViewState] = useState<MonthView>(lastMonthView);
  const setView = (v: MonthView) => {
    keepMonthView(v);
    setViewState(v);
  };
  const { data, isLoading, error } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false });
  const some = (data?.outlook?.categories ?? []).length > 0 || (data?.prediction?.category_predictions ?? []).length > 0;
  return (
    <AppShell title="Where it will likely go">
      <div className="max-w-2xl mx-auto">
        {isLoading ? (
          <div className="h-96 rounded-2xl bg-muted animate-pulse" aria-label="Loading your forecast" />
        ) : error ? (
          <p role="alert" className="py-8 text-sm text-destructive">{errorMessage(error, "Could not load your forecast.")}</p>
        ) : some ? (
          <CategoryForecast full pred={data?.prediction} outlook={data?.outlook} view={view} onView={setView} />
        ) : (
          <p className="text-sm text-muted-foreground">Nothing to show yet. Add what you spend and it appears here.</p>
        )}
      </div>
    </AppShell>
  );
}
