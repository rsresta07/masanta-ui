"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getTransactions } from "../api";
import { Card } from "./Card";
import { TransactionList } from "./TransactionList";

/** The last few entries, so a new one can be seen (and fixed) straight away. */
export function RecentEntries() {
  const { data } = useQuery({
    queryKey: ["transactions", "recent"],
    queryFn: () => getTransactions({ page: 1, limit: 5 }),
    retry: false,
  });
  if (!data || data.items.length === 0) return null;
  return (
    <Card className="px-2 py-4 space-y-3">
      <div className="flex items-center justify-between px-3">
        <h2 className="text-base font-bold">Latest entries</h2>
        <Link href="/transactions" className="flex items-center h-11 -my-2 text-sm font-medium text-primary hover:opacity-80">
          See all
        </Link>
      </div>
      <TransactionList items={data.items} />
    </Card>
  );
}
