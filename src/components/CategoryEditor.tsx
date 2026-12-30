"use client";

import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { clsx } from "clsx";
import { createCategory, deleteCategory, errorMessage, updateCategory, type CategoryItem, type CategoryStyle } from "../api";
import { BUCKET_ORDER, bucketLabel } from "../lib/buckets";
import { askConfirm } from "../lib/confirm";
import { COLOR_CHOICES, ICON_CHOICES, lookOf } from "../lib/look";
import { useRefreshMoney } from "../lib/useRefreshMoney";
import { CategoryIcon } from "./CategoryIcon";

const pill = (on: boolean) =>
  clsx(
    "h-10 px-3.5 rounded-full text-sm font-medium transition cursor-pointer",
    on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:opacity-80",
  );

const ALL = [...BUCKET_ORDER, ""] as readonly string[]; // "" is income

/**
 * Name (only when new), type, icon and color of one category. `buckets` limits what it may count as; with one there is
 * nothing to choose. `onDone` gets what was saved, or nothing after a delete or Cancel.
 */
export function CategoryEditor({ item, name: first = "", buckets = ALL, onDone }: { item?: CategoryItem; name?: string; buckets?: readonly string[]; onDone: (saved?: { name: string; bucket: string }) => void }) {
  const refresh = useRefreshMoney();
  const [name, setName] = useState(item?.name ?? first);
  const [style, setStyle] = useState<CategoryStyle>({
    icon: item?.icon ?? "",
    color: item?.color ?? "",
    bucket: item ? item.bucket : buckets[0],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const guess = lookOf(name || "?", []);
  const look = { icon: style.icon || guess.icon, color: style.color || guess.color };

  const run = async (work: () => Promise<unknown>, saved?: { name: string; bucket: string }) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await refresh();
      onDone(saved);
    } catch (e) {
      setError(errorMessage(e, "Could not save."));
    } finally {
      setBusy(false);
    }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation(); // it may be open on top of another form
    const saved = { name: item?.name ?? name.trim(), bucket: style.bucket };
    void run(() => (item ? updateCategory(item.id, style) : createCategory(saved.name, style)), saved);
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
      {buckets.length > 1 && (
        <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
          {buckets.map((b) => (
            <button key={b || "income"} type="button" aria-pressed={style.bucket === b} onClick={() => setStyle({ ...style, bucket: b })} className={pill(style.bucket === b)}>
              {b ? bucketLabel(b) : "Income"}
            </button>
          ))}
        </div>
      )}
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
        <button type="button" onClick={() => onDone()} className="h-11 px-4 rounded-full text-sm font-medium text-muted-foreground hover:bg-accent cursor-pointer">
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
