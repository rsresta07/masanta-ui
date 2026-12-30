"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { clsx } from "clsx";
import { dateInWords, dayOfMonth, isDate, localDay, monthLabel, monthNames, monthOfDay, monthRange, bsIndex, toDay, toISO, weekday, type Calendar } from "../lib/bs";
import { formatDay, formatShortDate } from "../lib/format";
import { useCalendar } from "../lib/useCalendar";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** A date with a calendar of the budget's months that opens in the form, under the field. Never the browser's own picker. */
export function DateField({ label, value, onChange, optional }: { label: string; value: string; onChange: (iso: string) => void; optional?: boolean }) {
  const cal = useCalendar();
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLButtonElement>(null);
  const day = isDate(value) ? toDay(value) : null;
  const pick = (iso: string) => {
    onChange(iso);
    setOpen(false);
    field.current?.focus();
  };
  return (
    <div className="space-y-1">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <button
        ref={field}
        type="button"
        aria-expanded={open}
        aria-label={`${label}: ${day === null ? "none" : `${dateInWords(day, cal)}, ${formatDay(value)}`}`}
        onClick={() => setOpen(!open)}
        className={clsx(
          "field-box w-full h-11 px-3 flex items-center justify-between gap-2 rounded-lg bg-background border text-base lg:text-sm transition cursor-pointer",
          open ? "border-primary" : "border-input",
        )}
      >
        {day === null ? <span className="text-muted-foreground">No date</span> : <span className="truncate">{dateInWords(day, cal)}</span>}
        {day !== null && <span className="shrink-0 text-xs text-muted-foreground">{cal === "english" ? dateInWords(day, "nepali") : formatDay(value)}</span>}
      </button>
      {open && <MonthGrid key={cal} cal={cal} picked={day} onPick={(d) => pick(toISO(d))} />}
      {optional && value && (
        <button type="button" onClick={() => pick("")} className="h-11 lg:h-9 text-sm font-medium text-primary hover:opacity-80 transition cursor-pointer">
          Remove date
        </button>
      )}
    </div>
  );
}

/** One month. The small number in each square is the day in the other calendar. */
function MonthGrid({ cal, picked, onPick }: { cal: Calendar; picked: number | null; onPick: (day: number) => void }) {
  const [today] = useState(() => localDay(new Date()));
  // The day the arrow keys are on; the month shown is the one it is in.
  const [cursor, setCursor] = useState(picked ?? today);
  const byKey = useRef(false);
  const other = cal === "english" ? "nepali" : "english";
  const month = monthOfDay(cursor, cal);
  const [first, last] = monthRange(month, cal);
  const days = Array.from({ length: last - first + 1 }, (_, i) => first + i);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    byKey.current = true;
    setCursor(cursor + step);
  };
  const arrow = "flex items-center justify-center size-11 rounded-full hover:bg-accent active:scale-95 transition cursor-pointer";
  return (
    <div ref={(el) => el?.scrollIntoView({ block: "nearest" })} role="group" aria-label="Calendar" className="w-full max-w-sm mx-auto pt-1 space-y-1">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Earlier month" onClick={() => setCursor(monthRange(month - 1, cal)[0])} className={arrow}>
          <ChevronLeft className="size-5" />
        </button>
        <div aria-live="polite" className="text-center">
          <p className="text-sm font-bold">{monthLabel(month, cal)}</p>
          <p className="text-xs text-muted-foreground">
            {cal === "english"
              ? `${dateInWords(first, other)} to ${dateInWords(last, other)}`
              : `${formatShortDate(toISO(first))} to ${formatShortDate(toISO(last))}`}
          </p>
        </div>
        <button type="button" aria-label="Later month" onClick={() => setCursor(monthRange(month + 1, cal)[0])} className={arrow}>
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div aria-hidden className="grid grid-cols-7 gap-0.5 text-center text-xs text-muted-foreground">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div onKeyDown={onKeyDown} className="grid grid-cols-7 gap-0.5">
        {days.map((d) => (
          <button
            key={d}
            ref={(el) => {
              if (d === cursor && byKey.current) el?.focus();
            }}
            type="button"
            tabIndex={d === cursor ? 0 : -1}
            aria-pressed={d === picked}
            aria-current={d === today ? "date" : undefined}
            aria-label={`${dateInWords(d, cal)}, ${cal === "english" ? dateInWords(d, other) : formatShortDate(toISO(d))}`}
            onClick={() => onPick(d)}
            style={d === first ? { gridColumnStart: weekday(first) + 1 } : undefined}
            className={clsx(
              "h-11 lg:h-10 flex flex-col items-center justify-center rounded-md border tabular-nums active:scale-95 transition cursor-pointer",
              d === today ? "border-primary" : "border-transparent",
              d === picked ? "bg-primary text-primary-foreground" : "hover:bg-accent",
            )}
          >
            <span className="text-base lg:text-sm font-medium leading-tight">{dayOfMonth(d, cal)}</span>
            <span className={clsx("text-[11px] leading-tight", d !== picked && "text-muted-foreground")}>{dayOfMonth(d, other)}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onPick(today)}
        className="w-full h-11 lg:h-9 inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium text-primary hover:bg-accent transition cursor-pointer"
      >
        <Check className="size-4" />
        Today, {dayOfMonth(today, cal)} {monthNames(cal)[bsIndex(monthOfDay(today, cal))]}
      </button>
    </div>
  );
}
