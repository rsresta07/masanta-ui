"use client";

import { useState, useMemo } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { Tags, Plus, Trash2 } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { SearchInput } from "../../components/SearchInput";
import { Pagination } from "../../components/Pagination";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getWorkbookBucketCategories,
  type CategoryItem,
} from "../../api";
import { formatNPR } from "../../lib/format";
import { useDebounced, useInfiniteList } from "../../lib/useInfiniteList";

export default function CategoriesPage() {
  const queryClient = useQueryClient();
  const [newName, setNewName] = useState("");
  const [search, setSearch] = useState("");
  const [wbSearch, setWbSearch] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const debouncedSearch = useDebounced(search.trim());
  const {
    items: filtered,
    total: matchingCount,
    summary,
    isLoading,
    hasMore,
    isFetchingMore,
    fetchMore,
  } = useInfiniteList(["categories", debouncedSearch], (p) =>
    getCategories({ ...p, search: debouncedSearch }),
  );

  const {
    data: wbPages,
    isLoading: wbLoading,
    fetchNextPage: fetchMoreWb,
    hasNextPage: hasMoreWb,
    isFetchingNextPage: isFetchingMoreWb,
  } = useInfiniteQuery({
    queryKey: ["workbook-bucket-categories", wbSearch],
    queryFn: ({ pageParam = 1 }) =>
      getWorkbookBucketCategories({
        page: pageParam,
        limit: 10,
        search: wbSearch,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.page + 1 : undefined,
    retry: false,
  });

  const workbookCategories = useMemo(
    () => wbPages?.pages.flatMap((p) => p.items) ?? [],
    [wbPages],
  );
  const workbookTotal = wbPages?.pages[0]?.total ?? 0;

  const totalTracked = summary?.total_tracked ?? 0;
  const defaultCount = summary?.default_count ?? 0;
  const customCount = summary?.custom_count ?? 0;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setSaving(true);
    setError("");
    try {
      await createCategory(trimmed);
      setNewName("");
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    } catch {
      setError("Could not create category (it may already exist).");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: CategoryItem) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Delete category "${cat.name}"?`)
    ) {
      return;
    }
    setError("");
    try {
      await deleteCategory(cat.id);
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    } catch {
      setError("Could not delete category.");
    }
  };

  return (
    <AppShell
      title="Categories"
      subtitle="Transaction NLP categories and workbook budget categories"
    >
      <div className="space-y-8">
        {/* Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-6 border-b border-border">
          <div>
            <p className="text-xs text-muted-foreground">Total Categories</p>
            <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
              {defaultCount + customCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Default</p>
            <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
              {defaultCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Custom</p>
            <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-primary mt-1">
              {customCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Tracked Spend</p>
            <p className="text-xl lg:text-2xl font-mono tabular-nums font-bold text-foreground mt-1">
              {formatNPR(totalTracked)}
            </p>
          </div>
        </section>

        {/* Add & Search */}
        <section className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreate} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="New category name (e.g. Subscriptions)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="flex-1 h-11 lg:h-9 px-3 rounded-md bg-background border border-input text-base lg:text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 h-11 lg:h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
              >
                <Plus className="size-4" />
                <span>{saving ? "Adding..." : "Add Category"}</span>
              </button>
            </form>

            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Filter categories..."
            />
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}
        </section>

        {/* Transaction Categories */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <Tags className="size-4 text-primary" />
            <span>Transaction Categories ({matchingCount})</span>
          </h2>

          {isLoading ? (
            <div className="h-48 rounded-md bg-muted animate-pulse" />
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              No categories found.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between min-h-12 py-2.5 gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {cat.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {cat.is_default ? "Default" : "Custom"} •{" "}
                      <span className="tabular-nums">
                        {cat.transaction_count}
                      </span>{" "}
                      transactions
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-mono tabular-nums font-medium text-foreground">
                      {formatNPR(cat.total_amount)}
                    </span>
                    {!cat.is_default && (
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        aria-label={`Delete ${cat.name}`}
                        className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <Pagination
            mode="infinite"
            hasMore={hasMore}
            isFetchingNextPage={isFetchingMore}
            onLoadMore={fetchMore}
            loadedCount={filtered.length}
            totalCount={matchingCount}
            itemLabel="categories"
          />
        </section>

        {/* Workbook Bucket Categories */}
        {(workbookTotal > 0 || wbSearch.trim() !== "" || wbLoading) && (
          <section className="space-y-4 pt-6 border-t border-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-foreground">
                Workbook Bucket Categories ({workbookTotal})
              </h2>
              <SearchInput
                value={wbSearch}
                onChange={setWbSearch}
                placeholder="Search workbook category or bucket..."
                className="sm:max-w-xs"
              />
            </div>

            {wbLoading ? (
              <div className="space-y-2 py-2">
                <div className="h-10 rounded-md bg-muted animate-pulse" />
                <div className="h-10 rounded-md bg-muted animate-pulse" />
              </div>
            ) : workbookCategories.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No workbook categories matching &quot;{wbSearch}&quot;.
              </p>
            ) : (
              <>
                <div className="divide-y divide-border">
                  {workbookCategories.map((item) => (
                    <div
                      key={`${item.bucket}-${item.category}`}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-medium text-foreground">
                          {item.category}
                        </span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {item.bucket}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-medium text-foreground">
                        {formatNPR(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
                <Pagination
                  mode="infinite"
                  hasMore={!!hasMoreWb}
                  isFetchingNextPage={isFetchingMoreWb}
                  onLoadMore={() => fetchMoreWb()}
                  loadedCount={workbookCategories.length}
                  totalCount={workbookTotal}
                  itemLabel="categories"
                />
              </>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
