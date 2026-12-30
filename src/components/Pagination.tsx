"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { clsx } from "clsx";

interface InfinitePaginationProps {
  mode: "infinite";
  hasMore: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  /** Leave it out where the number says nothing useful. */
  loadedCount?: number;
  totalCount?: number;
  itemLabel?: string;
}

interface PageNumberPaginationProps {
  mode: "pages";
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalCount?: number;
  itemLabel?: string;
}

export type PaginationProps =
  | InfinitePaginationProps
  | PageNumberPaginationProps;

function buildPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | "...")[] = [1];
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

export function Pagination(props: PaginationProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  const isInfinite = props.mode === "infinite";
  const hasMore = isInfinite ? props.hasMore : false;
  const isFetching = isInfinite ? props.isFetchingNextPage : false;
  const onLoadMore = isInfinite ? props.onLoadMore : undefined;

  useEffect(() => {
    if (!isInfinite || !hasMore || isFetching || !onLoadMore) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isInfinite, hasMore, isFetching, onLoadMore]);

  if (props.mode === "infinite") {
    const label = props.itemLabel ?? "items";
    return (
      <div className="flex flex-col items-center gap-2 pt-4">
        <div ref={sentinelRef} className="h-1 w-full" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground font-mono tabular-nums">
          {props.loadedCount !== undefined && (
            <span>
              Showing {props.loadedCount}
              {typeof props.totalCount === "number" ? ` of ${props.totalCount}` : ""} {label}
            </span>
          )}
          {props.hasMore && (
            <button
              type="button"
              onClick={props.onLoadMore}
              disabled={props.isFetchingNextPage}
              className="flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-secondary text-secondary-foreground text-xs font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              {props.isFetchingNextPage && (
                <Loader2 className="size-3.5 animate-spin" />
              )}
              <span>
                {props.isFetchingNextPage ? "Loading..." : "Load more"}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (props.totalPages <= 1) return null;
  const pages = buildPageNumbers(props.page, props.totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
      <span className="text-xs text-muted-foreground font-mono tabular-nums">
        Page {props.page} of {props.totalPages}
        {typeof props.totalCount === "number" &&
          ` • ${props.totalCount} ${props.itemLabel ?? "items"}`}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => props.onPageChange(props.page - 1)}
          disabled={props.page <= 1}
          aria-label="Previous page"
          className="flex items-center justify-center size-9 rounded-md border border-border text-foreground hover:bg-accent disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer"
        >
          <ChevronLeft className="size-4" />
        </button>
        {pages.map((p, idx) =>
          p === "..." ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-2 text-xs text-muted-foreground"
            >
              ...
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => props.onPageChange(p)}
              className={clsx(
                "min-w-9 h-9 px-2.5 rounded-md text-xs font-mono tabular-nums font-medium transition cursor-pointer",
                p === props.page
                  ? "bg-primary text-primary-foreground"
                  : "border border-border text-foreground hover:bg-accent",
              )}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => props.onPageChange(props.page + 1)}
          disabled={props.page >= props.totalPages}
          aria-label="Next page"
          className="flex items-center justify-center size-9 rounded-md border border-border text-foreground hover:bg-accent disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
