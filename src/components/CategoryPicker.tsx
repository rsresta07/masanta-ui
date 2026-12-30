"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Plus } from "lucide-react";
import { clsx } from "clsx";
import { sameSort, type CategoryOption } from "../lib/look";
import { find } from "../lib/smart";
import { CategoryEditor } from "./CategoryEditor";
import { CategoryIcon } from "./CategoryIcon";
import { ChipRow } from "./ChipRow";
import { Sheet } from "./Sheet";

interface Props {
  options: CategoryOption[];
  value: string;
  /** What a new one may count as; "" is income. */
  buckets: readonly string[];
  /** Gets the category's usual bucket too; both are empty when it is taken off again. */
  onChange: (name: string, bucket: string) => void;
}

/** Picks a category: a row for a quick choice, and a sheet with all of them that can also make a new one. */
export function CategoryPicker({ options, value, buckets, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.name.toLowerCase() === value.trim().toLowerCase());
  const name = chosen?.name ?? value.trim(); // one that was deleted since still shows
  const close = () => setOpen(false);
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs text-muted-foreground">Category</p>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={name ? `Category: ${name}. Change it` : "Choose or make a category"}
        onClick={() => setOpen(true)}
        className="field-box w-full flex items-center gap-2 h-12 px-3 rounded-lg bg-background border border-input text-left text-base lg:text-sm hover:bg-accent/60 transition-colors cursor-pointer"
      >
        {name && <CategoryIcon name={name} size="sm" />}
        <span className={clsx("flex-1 truncate", !name && "text-muted-foreground")}>{name || "Choose or make one"}</span>
        <ChevronRight className="size-4.5 shrink-0 text-muted-foreground" />
      </button>
      {options.length > 0 && (
        <ChipRow
          label="Category"
          hideLabel
          options={options.map((o) => ({ key: o.name, label: o.name, icon: <span className="-ml-2"><CategoryIcon name={o.name} size="sm" /></span> }))}
          value={chosen?.name ?? null}
          onChange={(n) => (n === chosen?.name ? onChange("", "") : onChange(n, options.find((o) => o.name === n)?.bucket ?? ""))}
        />
      )}
      {/* On the body: the sheet this form is in would cut it off. */}
      {typeof document !== "undefined" &&
        createPortal(
          <div
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.stopPropagation(); // closes this one, not the form under it
              close();
            }}
          >
            <Sheet open={open} onClose={close} title="Select category" className="min-h-[60dvh]">
              <CategoryList
                options={options}
                chosen={name}
                buckets={buckets}
                onPick={(o) => {
                  close();
                  onChange(o.name, o.bucket);
                }}
              />
            </Sheet>
          </div>,
          document.body,
        )}
    </div>
  );
}

const tile = "w-full flex flex-col items-center gap-1 px-0.5 py-2 rounded-xl hover:bg-accent/60 transition-colors cursor-pointer";

function CategoryList({ options, chosen, buckets, onPick }: { options: CategoryOption[]; chosen: string; buckets: readonly string[]; onPick: (o: CategoryOption) => void }) {
  const [text, setText] = useState("");
  const [making, setMaking] = useState(false);
  const typed = text.trim();
  const found = find(text, options, (o) => o.name);
  const like = found.length ? undefined : sameSort(text, options);
  const shown = !typed ? options : like ? [like] : found;
  const isNew = !!typed && !found.some((o) => o.name.toLowerCase() === typed.toLowerCase());
  if (making) {
    return (
      <>
        <h3 className="text-sm font-bold">New category</h3>
        <CategoryEditor name={typed} buckets={buckets} onDone={(saved) => (saved ? onPick(saved) : setMaking(false))} />
      </>
    );
  }
  return (
    <div className="space-y-4">
      <input
        type="search"
        aria-label="Search categories"
        placeholder="Search"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="w-full h-11 px-3 rounded-lg bg-background border border-input text-base lg:text-sm"
      />
      {shown.length === 0 && <p className="text-sm text-muted-foreground">No category fits. You can make it a new one.</p>}
      <ul className="grid grid-cols-4 gap-1 sm:grid-cols-5">
        {shown.map((o) => (
          <li key={o.name}>
            <button type="button" aria-pressed={o.name === chosen} onClick={() => onPick(o)} className={clsx(tile, o.name === chosen && "bg-primary/15 font-bold")}>
              <CategoryIcon name={o.name} size="lg" square />
              <span className="w-full truncate text-center text-xs">{o.name}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" aria-label={isNew ? `New category "${typed}"` : "New category"} onClick={() => setMaking(true)} className={tile}>
            <span className="flex size-12 items-center justify-center rounded-lg border-2 border-input text-primary">
              <Plus className="size-5" />
            </span>
            <span className="w-full truncate text-center text-xs text-primary">{isNew ? `Add "${typed}"` : "New"}</span>
          </button>
        </li>
      </ul>
    </div>
  );
}
