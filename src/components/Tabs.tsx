import { useEffect, useRef } from "react";
import { clsx } from "clsx";

/** One row of pill tabs. On phones it scrolls sideways, edge to edge, and never wraps. */
export function Tabs<K extends string | number>({
  tabs,
  value,
  onChange,
  label,
  fill,
}: {
  tabs: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  label: string;
  /** A few tabs that share the whole width. */
  fill?: boolean;
}) {
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Keeps the chosen tab in sight, also when a link opened it.
    const row = active.current?.closest("[role=group]");
    if (row && active.current) {
      const b = active.current;
      row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2 });
    }
  }, [value]);

  return (
    <div role="group" aria-label={label} className="relative -mx-4 px-4 lg:mx-0 lg:px-0 overflow-x-auto">
      <div className={clsx("flex gap-1 p-1 rounded-full bg-muted", !fill && "w-fit")}>
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={value === t.key}
            ref={value === t.key ? active : undefined}
            onClick={() => onChange(t.key)}
            className={clsx(
              fill && "flex-1",
              "h-10 lg:h-9 px-4 rounded-full text-sm font-medium whitespace-nowrap transition cursor-pointer",
              value === t.key ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
