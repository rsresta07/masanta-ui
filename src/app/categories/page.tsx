"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { clsx } from "clsx";
import { AppShell } from "../../components/AppShell";
import { Card } from "../../components/Card";
import { CategoryIcon } from "../../components/CategoryIcon";
import { useRefreshMoney } from "../../components/EntrySheet";
import { Pagination } from "../../components/Pagination";
import { SearchInput } from "../../components/SearchInput";
import {
  createCategory,
  deleteCategory,
  errorMessage,
  getCategories,
  updateCategory,
  type CategoryItem,
  type CategoryStyle,
} from "../../api";
import { BUCKET_ORDER, bucketLabel } from "../../lib/buckets";
import { askConfirm } from "../../lib/confirm";
import { formatNPR } from "../../lib/format";
import { COLOR_CHOICES, ICON_CHOICES, lookOf } from "../../lib/look";
import { useDebounced, useInfiniteList } from "../../lib/useInfiniteList";

const NEW = "new";
const pill = (on: boolean) =>
  clsx(
    "h-10 px-3.5 rounded-full text-sm font-medium transition cursor-pointer",
    on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:opacity-80",
  );

/** Name (only when new), type, icon and color of one category. */
function CategoryEditor({ item, onDone }: { item?: CategoryItem; onDone: () => void }) {
  const refresh = useRefreshMoney();
  const [name, setName] = useState(item?.name ?? "");
  const [style, setStyle] = useState<CategoryStyle>({
    icon: item?.icon ?? "",
    color: item?.color ?? "",
    bucket: item ? item.bucket : "Fundamentals",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const guess = lookOf(name || "?", []);
  const look = { icon: style.icon || guess.icon, color: style.color || guess.color };

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await refresh();
      onDone();
    } catch (e) {
      setError(errorMessage(e, "Could not save."));
    } finally {
      setBusy(false);
    }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    void run(() => (item ? updateCategory(item.id, style) : createCategory(name.trim(), style)));
  };

  return (
    <form onSubmit={save} className="space-y-4 py-3">
      <div className="flex items-center gap-3">
        <CategoryIcon name={name} look={look} size="lg" />
        {item ? (
          <span className="text-base font-bold">{item.name}</span>
        ) : (
          <input
            autoFocus
            required
            type="text"
            aria-label="Category name"
            placeholder="Category name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 min-w-0 h-11 px-3 rounded-lg bg-background border border-input text-base lg:text-sm"
          />
        )}
      </div>
      <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
        {[...BUCKET_ORDER, ""].map((b) => (
          <button key={b || "income"} type="button" aria-pressed={style.bucket === b} onClick={() => setStyle({ ...style, bucket: b })} className={pill(style.bucket === b)}>
            {b ? bucketLabel(b) : "Income"}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Icon" className="grid grid-cols-[repeat(auto-fill,2.75rem)] gap-1">
        {ICON_CHOICES.map((i) => (
          <button
            key={i}
            type="button"
            aria-label={`Icon ${i}`}
            aria-pressed={look.icon === i}
            onClick={() => setStyle({ ...style, icon: i })}
            className={clsx("size-11 rounded-full text-xl cursor-pointer hover:bg-accent", look.icon === i && "bg-primary/15 ring-2 ring-primary")}
          >
            {i}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Color" className="grid grid-cols-[repeat(auto-fill,2.75rem)] gap-1">
        {COLOR_CHOICES.map((c, n) => (
          <button
            key={c}
            type="button"
            aria-label={`Color ${n + 1}`}
            aria-pressed={look.color === c}
            onClick={() => setStyle({ ...style, color: c })}
            className={clsx("flex items-center justify-center size-11 rounded-full cursor-pointer", look.color === c && "ring-2 ring-foreground")}
          >
            <span className="size-8 rounded-full" style={{ backgroundColor: c }} />
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        <button type="submit" disabled={busy || !name.trim()} className="h-11 px-6 rounded-full bg-primary text-primary-foreground text-sm font-bold cursor-pointer disabled:opacity-50">
          {busy ? "Saving..." : "Save"}
        </button>
        <button type="button" onClick={onDone} className="h-11 px-4 rounded-full text-sm font-medium text-muted-foreground hover:bg-accent cursor-pointer">
          Cancel
        </button>
        {item && !item.is_default && (
          <button
            type="button"
            disabled={busy}
            aria-label={`Delete ${item.name}`}
            onClick={async () => {
              if (await askConfirm(`Delete the category "${item.name}"?`)) await run(() => deleteCategory(item.id));
            }}
            className="ml-auto flex items-center justify-center size-11 rounded-full text-destructive hover:bg-destructive/10 cursor-pointer"
          >
            <Trash2 className="size-5" />
          </button>
        )}
      </div>
    </form>
  );
}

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
