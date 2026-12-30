"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { clsx } from "clsx";
import { suggest, type Suggestion } from "../lib/titles";
import { CategoryIcon } from "./CategoryIcon";

/** A title, with titles used before in a list under it while typing. `onPick` gets the one that was chosen. */
export function TitleField({
  label,
  placeholder,
  value,
  onChange,
  suggestions,
  onPick,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (title: string) => void;
  suggestions: Suggestion[];
  onPick: (s: Suggestion) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = open ? suggest(value, suggestions) : [];
  const pick = (s: Suggestion) => {
    onPick(s);
    setOpen(false);
    setActive(-1);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!list.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((active + (e.key === "ArrowDown" ? 1 : active < 0 ? 0 : -1) + list.length) % list.length);
    } else if (e.key === "Enter" && list[active]) {
      e.preventDefault(); // chooses, and does not save the entry yet
      pick(list[active]);
    } else if (e.key === "Escape") {
      e.stopPropagation(); // closes the list, not the sheet
      setOpen(false);
    }
  };
  return (
    <div className="relative space-y-1">
      <label htmlFor={id} className="block text-xs text-muted-foreground">
        {label}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={list.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={list[active] ? `${id}-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="field-box w-full h-11 px-3 rounded-lg bg-background border border-input text-base lg:text-sm"
      />
      {list.length > 0 && (
        <ul id={`${id}-list`} role="listbox" aria-label="Used before" className="absolute inset-x-0 top-full z-10 mt-1 rounded-lg border border-input bg-popover p-1 shadow-md">
          {list.map((s, i) => (
            <li
              key={s.title}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} // keeps the field, so the list is still there for the click
              onClick={() => pick(s)}
              className={clsx("flex items-center gap-2 min-h-11 lg:min-h-10 rounded-md px-2 text-sm cursor-pointer hover:bg-accent", i === active && "bg-accent")}
            >
              <CategoryIcon name={s.category || "Loan"} size="sm" />
              <span className="truncate">{s.title}</span>
              {s.category && s.category !== s.title && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{s.category}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
