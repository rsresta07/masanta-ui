"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { Card } from "../../components/Card";
import { CategoryEditor } from "../../components/CategoryEditor";
import { CategoryIcon } from "../../components/CategoryIcon";
import { Pagination } from "../../components/Pagination";
import { SearchInput } from "../../components/SearchInput";
import { getCategories } from "../../api";
import { bucketLabel } from "../../lib/buckets";
import { formatNPR } from "../../lib/format";
import { useDebounced, useInfiniteList } from "../../lib/useInfiniteList";

const NEW = "new";
export default function CategoriesPage() {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState("");
  const term = useDebounced(search.trim());
  const { items, total, isLoading, hasMore, isFetchingMore, fetchMore } = useInfiniteList(
    ["categories", term],
    (p) => getCategories({ ...p, search: term }),
    { limit: 20 },
  );

  return (
    <AppShell
      title="Categories"
      actions={
        <button
          type="button"
          onClick={() => setOpen(NEW)}
          className="flex items-center gap-2 h-11 lg:h-10 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
        >
          <Plus className="size-4" />
          New category
        </button>
      }
    >
      <div className="max-w-2xl mx-auto space-y-4">
        {open === NEW && (
          <Card>
            <CategoryEditor onDone={() => setOpen("")} />
          </Card>
        )}
        <SearchInput value={search} onChange={setSearch} placeholder="Search categories" />
        <Card className="p-2">
          {isLoading ? (
            <div className="h-48 rounded-xl bg-muted animate-pulse" />
          ) : items.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No categories found.</p>
          ) : (
            <ul>
              {items.map((c) => (
                <li key={c.id}>
                  {open === c.id ? (
                    <div className="px-3">
                      <CategoryEditor item={c} onDone={() => setOpen("")} />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setOpen(c.id)}
                      className="w-full flex items-center gap-3 min-h-14 px-3 py-2 rounded-xl text-left hover:bg-accent/60 transition-colors cursor-pointer"
                    >
                      <CategoryIcon name={c.name} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium truncate">{c.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {c.bucket ? bucketLabel(c.bucket) : "Income"} · {c.transaction_count}{" "}
                          {c.transaction_count === 1 ? "entry" : "entries"}
                        </span>
                      </span>
                      <span className="font-mono text-sm font-medium">{formatNPR(c.total_amount)}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Pagination
            mode="infinite"
            hasMore={hasMore}
            isFetchingNextPage={isFetchingMore}
            onLoadMore={fetchMore}
            loadedCount={items.length}
            totalCount={total}
            itemLabel="categories"
          />
        </Card>
      </div>
    </AppShell>
  );
}
