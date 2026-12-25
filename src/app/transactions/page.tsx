"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { Card } from "../../components/Card";
import { Pagination } from "../../components/Pagination";
import { SearchInput } from "../../components/SearchInput";
import { TransactionList } from "../../components/TransactionList";
import { errorMessage, getBudgetWorkspace, getTransactions, pickCurrentMonth, type TransactionFilters } from "../../api";
import { formatNPR } from "../../lib/format";
import { monthFigures } from "../../lib/money";
import { openQuickAdd } from "../../lib/quickAddEvent";
import { useDebounced, useInfiniteList } from "../../lib/useInfiniteList";

const ALL = "all";
const select = "h-11 lg:h-10 px-3 rounded-full bg-card border border-input text-base lg:text-sm min-w-0";
const arrow =
  "flex items-center justify-center size-11 rounded-full text-foreground hover:bg-accent transition cursor-pointer disabled:opacity-30 disabled:cursor-default";

export default function TransactionsPage() {
  const { data: workspace } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false });
  const months = useMemo(() => workspace?.months ?? [], [workspace]);
  const [picked, setPicked] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [account, setAccount] = useState("");
  const [kind, setKind] = useState("");
  const term = useDebounced(search.trim());

  const current = pickCurrentMonth(months);
  // A search looks through everything; browsing goes month by month.
  const everything = picked === ALL || (picked === "" && term !== "");
  const month = everything ? undefined : (months.find((m) => m.id === picked) ?? current);
  const index = month ? months.findIndex((m) => m.id === month.id) : -1;
  const from = month?.start_date.slice(0, 10);
  const to = month?.end_date.slice(0, 10);

  const { items, total, summary, isLoading, error, hasMore, isFetchingMore, fetchMore } = useInfiniteList(
    ["transactions", term, category, account, kind, from ?? "", to ?? ""],
    (p) =>
      getTransactions({
        ...p,
        search: term,
        category: category || undefined,
        account: account || undefined,
        kind: (kind || undefined) as TransactionFilters["kind"],
        from,
        to,
      }),
    { limit: 20 },
  );

  const accounts = current?.accounts ?? [];
  const currencies = Object.fromEntries(accounts.map((a) => [a.account, a.currency ?? "NPR"]));
  const spent = summary?.spent ?? 0;
  const income = summary?.income ?? 0;
  const filtered = !!(term || category || account || kind);
  // The whole month also counts what goals paid for and money moved to savings accounts.
  const saved = month && !filtered ? monthFigures(month).saved : (summary?.saved ?? 0);

  return (
    <AppShell title="Transactions">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Earlier month"
            disabled={everything || index < 0 || index >= months.length - 1}
            onClick={() => setPicked(months[index + 1].id)}
            className={arrow}
          >
            <ChevronLeft className="size-5" />
          </button>
          <select
            aria-label="Month"
            value={everything ? ALL : (month?.id ?? "")}
            onChange={(e) => setPicked(e.target.value)}
            className="h-11 px-3 rounded-full bg-transparent text-center text-base font-bold hover:bg-accent cursor-pointer"
          >
            <option value={ALL}>All months</option>
            {months.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="Later month"
            disabled={everything || index <= 0}
            onClick={() => setPicked(months[index - 1].id)}
            className={arrow}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>

        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Out", value: spent, tone: "text-foreground" },
            { label: "In", value: income, tone: "text-primary" },
            { label: "In minus out", value: income - spent, tone: income >= spent ? "text-primary" : "text-destructive" },
          ].map((s) => (
            <Card key={s.label} className="px-2 py-3">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className={`font-mono text-sm sm:text-lg font-bold mt-0.5 ${s.tone}`}>{formatNPR(s.value)}</dd>
            </Card>
          ))}
        </dl>
        {saved !== 0 && (
          <p className="text-center text-xs text-muted-foreground">
            <span className="font-mono font-medium text-foreground">{formatNPR(Math.abs(saved))}</span>{" "}
            {saved > 0 ? "moved to savings, not counted as out." : "taken from savings, not counted as in."}
          </p>
        )}

        <div className="space-y-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, note or category" />
          <div className="grid grid-cols-3 gap-2">
            <select aria-label="Kind" value={kind} onChange={(e) => setKind(e.target.value)} className={select}>
              <option value="">Kind</option>
              <option value="expense">Spending</option>
              <option value="income">Income</option>
              <option value="saving">Savings</option>
              <option value="loan">Lent and borrowed</option>
              <option value="transfer">Transfers</option>
            </select>
            <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className={select}>
              <option value="">Category</option>
              {(summary?.categories ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select aria-label="Account" value={account} onChange={(e) => setAccount(e.target.value)} className={select}>
              <option value="">Account</option>
              {accounts.map((a) => (
                <option key={a.account} value={a.account}>
                  {a.account}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="h-64 rounded-2xl bg-muted animate-pulse" aria-label="Loading entries" />
        ) : error ? (
          <p role="alert" className="py-8 text-sm text-destructive">
            {errorMessage(error, "Could not load your entries.")}
          </p>
        ) : items.length === 0 ? (
          <Card className="py-10 text-center space-y-4">
            <p className="text-sm text-muted-foreground">
              {filtered ? "Nothing matches these filters." : `Nothing written down${month ? ` in ${month.name}` : ""} yet.`}
            </p>
            {!filtered && (
              <button
                type="button"
                onClick={() => openQuickAdd()}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-primary text-primary-foreground text-sm font-medium cursor-pointer"
              >
                <Plus className="size-4" />
                Add an entry
              </button>
            )}
          </Card>
        ) : (
          <Card className="px-2 py-4">
            <TransactionList items={items} currencies={currencies} />
            <Pagination
              mode="infinite"
              hasMore={hasMore}
              isFetchingNextPage={isFetchingMore}
              onLoadMore={fetchMore}
              loadedCount={items.length}
              totalCount={total}
              itemLabel="entries"
            />
          </Card>
        )}
      </div>
    </AppShell>
  );
}
