"use client";

import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { PAGE_SIZE, type PageParams, type PaginatedResponse } from "../api";

/** Returns `value` after it has stopped changing for `delay` ms (for search boxes). */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

/**
 * Loads a backend-paginated list one page at a time (infinite scroll / "Load more").
 * `key` should start with the list's invalidation prefix, e.g. ["debts", "list", search].
 * `summary` is the whole-list figures sent with the first page.
 */
export function useInfiniteList<T, S = unknown>(
  key: readonly unknown[],
  fetchPage: (params: PageParams) => Promise<PaginatedResponse<T, S>>,
  options: { enabled?: boolean; limit?: number } = {},
) {
  const limit = options.limit ?? PAGE_SIZE;
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage({ page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_more ? last.page + 1 : undefined),
    enabled: options.enabled ?? true,
    retry: false,
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const first = query.data?.pages[0];
  return {
    items,
    total: first?.total ?? 0,
    summary: first?.summary,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    hasMore: !!query.hasNextPage,
    isFetchingMore: query.isFetchingNextPage,
    fetchMore: () => void query.fetchNextPage(),
    refetch: query.refetch,
  };
}
