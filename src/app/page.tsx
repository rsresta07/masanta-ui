"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { useQuery } from "@tanstack/react-query";
import { AccountStrip } from "../components/AccountStrip";
import { AppShell } from "../components/AppShell";
import { InstallCard } from "../components/pwa/InstallCard";
import { RecentEntries } from "../components/RecentEntries";
import { CategoryForecast } from "../components/forecast/CategoryForecast";
import { MonthTiles, type MonthView } from "../components/forecast/MonthTiles";
import { NextMonth } from "../components/forecast/NextMonth";
import { PlannedCosts } from "../components/forecast/PlannedCosts";
import { ThisMonth } from "../components/forecast/ThisMonth";
import { TrackRecord } from "../components/forecast/TrackRecord";
import { Welcome } from "../components/forecast/Welcome";
import { errorMessage, getBudgetWorkspace, pickCurrentMonth } from "../api";

// Kept while the app is open, so hiding amounts or coming back does not jump to the other month.
let lastView: MonthView = "now";

export default function ForecastPage() {
  // Phones show one month at a time; wider screens show both.
  const [view, setViewState] = useState<MonthView>(() => lastView);
  const setView = (v: MonthView) => {
    lastView = v;
    setViewState(v);
  };
  const { data, isLoading, error } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });

  const pred = data?.prediction;
  const outlook = data?.outlook;
  const month = pickCurrentMonth(data?.months ?? []);
  const hasForecast = (pred?.predicted_total_expense ?? 0) > 0;
  const hasActivity = !!month && (month.total_net_income > 0 || month.expenses.length > 0 || month.starting_balance > 0);

  const both = hasForecast && !!outlook && !!month;

  return (
    <AppShell title="Home">
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2" aria-label="Loading your forecast">
          <div className="h-96 rounded-2xl bg-muted animate-pulse" />
          <div className="h-96 rounded-2xl bg-muted animate-pulse" />
        </div>
      ) : error ? (
        <p role="alert" className="py-8 text-sm text-destructive">
          {errorMessage(error, "Could not load your forecast.")}
        </p>
      ) : !hasForecast && !hasActivity ? (
        <div className="space-y-4">
          <Welcome />
          <AccountStrip accounts={month?.accounts ?? []} rates={data?.rates ?? { NPR: 1 }} />
        </div>
      ) : (
        <div className="space-y-4">
          {both && pred && outlook && (
            <MonthTiles
              view={view}
              onPick={setView}
              now={{ name: outlook.month, amount: outlook.projected }}
              next={{ name: pred.next_month, amount: pred.predicted_total_expense }}
            />
          )}
          <div className="grid gap-4 md:grid-cols-2 md:items-start">
            {outlook && month && (
              <div className={clsx("min-w-0", both && view !== "now" && "max-md:hidden")}>
                <ThisMonth outlook={outlook} month={month} tiled={both} />
              </div>
            )}
            {hasForecast && pred ? (
              <div className={clsx("min-w-0", both && view !== "next" && "max-md:hidden")}>
                <NextMonth pred={pred} startsIn={month?.is_current ? month.days_left : 0} tiled={both} />
              </div>
            ) : (
              <Welcome />
            )}
          </div>
          <InstallCard place="home" />
          {data && <PlannedCosts plans={data.planned ?? []} months={data.months} looks={data.looks ?? []} />}
          <AccountStrip accounts={month?.accounts ?? []} rates={data?.rates ?? { NPR: 1 }} />
          <div className="grid gap-4 md:grid-cols-2 md:items-start">
            <CategoryForecast pred={pred} outlook={outlook} view={view} onView={setView} tiled={both} />
            <div className="min-w-0 space-y-4">
              <RecentEntries />
              {hasForecast && pred && <TrackRecord pred={pred} />}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
