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
      <h2 className="px-3 text-base font-bold">Latest transactions</h2>
      <TransactionList items={data.items} />
      <Link href="/transactions" className="mx-3 inline-flex items-center h-11 lg:h-10 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition">
        See more
      </Link>
    </Card>
  );
}
