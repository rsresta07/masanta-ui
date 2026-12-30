"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { errorMessage, getBudgetWorkspace, pickCurrentMonth } from "../../../api";
import { AppShell } from "../../../components/AppShell";
import { MonthEditor } from "../../../components/MonthEditor";

/** Edit a month: `?month=<id>`, or the current one. Opened with Edit on the Budget page. */
export default function EditMonthPage() {
  return (
    <Suspense>
      <EditMonth />
    </Suspense>
  );
}

function EditMonth() {
  const router = useRouter();
  // Next.js keeps a page it leaves, with its state. Every visit starts afresh instead, or what was cancelled would be back.
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  const id = useSearchParams().get("month");
  // Always the newest copy: saving sends the whole month.
  const { data, error, isFetchedAfterMount } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false, refetchOnMount: "always" });
  const months = data?.months ?? [];
  const month = id ? months.find((m) => m.id === id) : pickCurrentMonth(months);
  const leave = () => (window.history.length > 1 ? router.back() : router.push("/workbook"));
  return (
    <AppShell title={month ? `Edit ${month.name}` : "Edit month"}>
      <div className="max-w-2xl mx-auto">
        {error ? (
          <p role="alert" className="py-8 text-sm text-destructive">{errorMessage(error, "Could not load the month.")}</p>
        ) : !isFetchedAfterMount ? (
          <div className="h-96 rounded-2xl bg-muted animate-pulse" aria-label="Loading the month" />
        ) : month ? (
          <MonthEditor key={`${month.id}|${visit}`} month={month} previous={months[months.indexOf(month) + 1]} rates={data?.rates ?? { NPR: 1 }} onDone={leave} />
        ) : (
          <p className="py-8 text-sm text-muted-foreground">That month no longer exists.</p>
        )}
      </div>
    </AppShell>
  );
}
