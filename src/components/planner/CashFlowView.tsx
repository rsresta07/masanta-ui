"use client";

import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { PAGE_SIZE, getCashFlow } from "../../api";
import { Pagination } from "../Pagination";
import { formatNPR, formatShortDate } from "../../lib/format";

export function CashFlowView() {
  const query = useInfiniteQuery({
    queryKey: ["cashflow"],
    queryFn: ({ pageParam }) => getCashFlow({ page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_more ? last.page + 1 : undefined),
    retry: false,
  });
  const { isLoading } = query;
  // The summary figures are the same on every page; events are added page by page.
  const first = query.data?.pages[0];
  const events = query.data?.pages.flatMap((p) => p.events) ?? [];
  const data = first ? { ...first, events } : undefined;

  if (isLoading) return <div className="h-48 rounded-md bg-muted animate-pulse" />;
  if (!data) return <p className="text-sm text-muted-foreground">Could not load the calendar.</p>;

  if (data.total === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing is scheduled yet. Add your salary, rent and subscriptions under{" "}
        <Link href="/settings?tab=recurring" className="text-primary underline underline-offset-2">
          Settings → Bills & income
        </Link>{" "}
        and they will appear here on their due dates.
      </p>
    );
  }

  // Group by date, keeping the order the server sent.
  const days: { date: string; events: typeof data.events }[] = [];
  for (const e of data.events) {
    const last = days[days.length - 1];
    if (last && last.date === e.date) last.events.push(e);
    else days.push({ date: e.date, events: [e] });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-sm text-foreground">
          Starting from{" "}
          <span className="font-mono tabular-nums font-bold">{formatNPR(data.opening_balance)}</span>{" "}
          in your accounts, through {formatShortDate(data.to)}.
        </p>
        {data.shortfall ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            Your balance would fall to{" "}
            <span className="font-mono tabular-nums">{formatNPR(data.lowest_balance)}</span> on{" "}
            {formatShortDate(data.lowest_date)}. Move money or shift a due date before then.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Lowest point{" "}
            <span className="font-mono tabular-nums text-foreground">{formatNPR(data.lowest_balance)}</span>
            {data.lowest_date ? ` on ${formatShortDate(data.lowest_date)}` : ""}. No shortfall expected.
          </p>
        )}
      </div>

      <div className="divide-y divide-border">
        {days.map((d) => (
          <div key={d.date} className="py-3 space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {formatShortDate(d.date)}
            </p>
            {d.events.map((e, i) => (
              <div key={`${e.name}-${i}`} className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-foreground truncate">{e.name}</span>
                <span className="flex items-baseline gap-4 shrink-0 text-sm font-mono tabular-nums">
                  <span className={e.kind === "income" ? "text-primary font-medium" : "text-foreground"}>
                    {e.kind === "income" ? "+" : "-"}
                    {formatNPR(e.amount)}
                  </span>
                  <span
                    className={`w-28 text-right text-xs ${e.balance_after < 0 ? "text-destructive font-medium" : "text-muted-foreground"}`}
                  >
                    {formatNPR(e.balance_after)}
                  </span>
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <Pagination
        mode="infinite"
        hasMore={!!query.hasNextPage}
        isFetchingNextPage={query.isFetchingNextPage}
        onLoadMore={() => void query.fetchNextPage()}
        loadedCount={events.length}
        totalCount={data.total}
        itemLabel="payments"
      />
      <p className="text-xs text-muted-foreground">
        Shows only recurring income and bills, in date order with income first on the same day. Everyday
        spending is not included, so keep some buffer above zero.
      </p>
    </div>
  );
}
