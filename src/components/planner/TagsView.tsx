"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { Pagination } from "../Pagination";
import { useDebounced, useInfiniteList } from "../../lib/useInfiniteList";
import { SearchInput } from "../SearchInput";
import {
  addTagEntry,
  deleteTagEntry,
  errorMessage,
  getTagEntries,
  getTags,
} from "../../api";
import { formatNPR, formatShortDate, parseAmount } from "../../lib/format";
import { amountInputClass, iconButton, inputClass, primaryButton } from "./shared";

function TagEntries({ tag, onChange }: { tag: string; onChange: () => void }) {
  const {
    items: data,
    total,
    isLoading,
    hasMore,
    isFetchingMore,
    fetchMore,
  } = useInfiniteList(["tag-entries", tag], (p) => getTagEntries(tag, p));
  const queryClient = useQueryClient();
  const remove = async (id: string) => {
    await deleteTagEntry(id);
    await queryClient.invalidateQueries({ queryKey: ["tag-entries", tag] });
    onChange();
  };
  if (isLoading) return <div className="h-10 rounded-md bg-muted animate-pulse" />;
  return (
    <div className="divide-y divide-border pl-1">
      {data.map((e) => (
        <div key={e.id} className="flex items-center justify-between gap-3 min-h-11 py-1">
          <div className="min-w-0">
            <p className="text-sm text-foreground truncate">
              {e.category || e.note || "Spent"}
              {e.category && e.note ? ` · ${e.note}` : ""}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">{formatShortDate(e.date)}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-sm font-mono tabular-nums">{formatNPR(e.amount)}</span>
            <button type="button" aria-label="Remove entry" onClick={() => remove(e.id)} className={iconButton}>
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      ))}
      <Pagination
        mode="infinite"
        hasMore={hasMore}
        isFetchingNextPage={isFetchingMore}
        onLoadMore={fetchMore}
        loadedCount={data.length}
        totalCount={total}
        itemLabel="entries"
      />
    </div>
  );
}

export function TagsView() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim());
  const {
    items: tags,
    total: tagTotal,
    isLoading,
    hasMore,
    isFetchingMore,
    fetchMore,
  } = useInfiniteList(["tags", debouncedSearch], (p) => getTags({ ...p, search: debouncedSearch }));
  const [open, setOpen] = useState<string | null>(null);
  const [tag, setTag] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["tags"] });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!tag.trim() || !(value > 0)) {
      setError("Enter a tag and an amount greater than zero.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await addTagEntry({ tag: tag.trim(), amount: value, category: category.trim() });
      setTag("");
      setAmount("");
      setCategory("");
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ["tag-entries"] });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground max-w-2xl">
        A category says what you bought. A tag says why: a festival, a trip, a
        wedding. Add <span className="font-mono">#dashain</span> to any quick-add line
        (<span className="font-mono">gifts 2500 #dashain</span>) and the amount is totalled here
        across every category and month.
      </p>

      <form onSubmit={submit} className="flex flex-wrap gap-3 max-w-3xl">
        <input
          type="text"
          placeholder="#tag"
          aria-label="Tag"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          className={`${inputClass} w-36`}
        />
        <input
          type="text"
          inputMode="decimal"
          placeholder="Amount (NPR)"
          aria-label="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={`${amountInputClass} w-36`}
        />
        <input
          type="text"
          placeholder="What for (optional)"
          aria-label="What for"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={`${inputClass} flex-1 min-w-40`}
        />
        <button type="submit" disabled={saving} className={primaryButton}>
          <Plus className="size-4" />
          <span>Add</span>
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <SearchInput value={search} onChange={setSearch} placeholder="Search tags..." />

      {isLoading ? (
        <div className="h-24 rounded-md bg-muted animate-pulse" />
      ) : tagTotal === 0 ? (
        <p className="text-sm text-muted-foreground">
          {debouncedSearch ? "No tags match your search." : "No tagged spending yet."}
        </p>
      ) : (
        <div className="divide-y divide-border">
          {tags.map((t) => (
            <div key={t.tag}>
              <button
                type="button"
                onClick={() => setOpen(open === t.tag ? null : t.tag)}
                aria-expanded={open === t.tag}
                className="w-full flex items-center justify-between gap-3 min-h-14 py-2 text-left cursor-pointer active:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">#{t.tag}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t.count} {t.count === 1 ? "entry" : "entries"} · {formatShortDate(t.first)}
                    {t.last !== t.first ? ` to ${formatShortDate(t.last)}` : ""}
                  </p>
                </div>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-mono tabular-nums font-medium">{formatNPR(t.total)}</span>
                  <ChevronDown
                    className={`size-4 text-muted-foreground transition-transform ${open === t.tag ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {open === t.tag && <TagEntries tag={t.tag} onChange={refresh} />}
            </div>
          ))}
        </div>
      )}
      {tagTotal > 0 && (
        <Pagination
          mode="infinite"
          hasMore={hasMore}
          isFetchingNextPage={isFetchingMore}
          onLoadMore={fetchMore}
          loadedCount={tags.length}
          totalCount={tagTotal}
          itemLabel="tags"
        />
      )}
    </div>
  );
}
