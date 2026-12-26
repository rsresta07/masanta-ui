"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { clsx } from "clsx";
import { downloadExport, errorMessage, getHousehold, setBudgetCalendar } from "../../api";
import type { Calendar } from "../../lib/bs";
import { askConfirm } from "../../lib/confirm";
import { Card } from "../Card";

const CHOICES: { value: Calendar; label: string }[] = [
  { value: "nepali", label: "Nepali" },
  { value: "english", label: "English" },
];

/** Whether the months of this budget are Nepali or English ones. The same for everyone who shares it. */
export function CalendarCard({ calendar }: { calendar: Calendar }) {
  const { data: household } = useQuery({ queryKey: ["household"], queryFn: getHousehold, retry: false });
  const [busy, setBusy] = useState<"change" | "backup" | null>(null);
  const [error, setError] = useState("");
  const guest = household?.is_owner === false;

  const pick = async (to: Calendar) => {
    if (to === calendar || busy) return;
    const yes = await askConfirm(`Change to ${to === "english" ? "English" : "Nepali"} months?`, {
      detail:
        "All your months are worked out again. Entries go to the month of their date. Bills and totals without a date move with their month. What is left, your accounts and your goals stay the same. Everyone who shares this budget sees the change.",
      action: "Change",
    });
    if (!yes) return;
    setBusy("change");
    setError("");
    try {
      await setBudgetCalendar(to);
      // Every page may still hold a month that no longer exists, so all of them start afresh.
      window.location.reload();
    } catch (e) {
      setError(errorMessage(e, "Could not change the months."));
      setBusy(null);
    }
  };

  const backup = async () => {
    setBusy("backup");
    setError("");
    try {
      await downloadExport("json");
    } catch (e) {
      setError(errorMessage(e, "Could not download your data."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="space-y-3">
      <div>
        <h2 id="calendar" className="text-base font-bold">
          Months
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          {calendar === "english"
            ? "Your budget runs from the 1st of January, February and so on."
            : "Your budget runs from the 1st of Baisakh, Jestha and so on."}
        </p>
      </div>
      <div role="radiogroup" aria-labelledby="calendar" className="grid grid-cols-2 gap-1 p-1 max-w-sm rounded-full bg-muted">
        {CHOICES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={calendar === value}
            disabled={guest || busy !== null}
            onClick={() => void pick(value)}
            className={clsx(
              "h-11 lg:h-10 rounded-full text-sm font-medium transition cursor-pointer disabled:cursor-not-allowed",
              calendar === value ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground disabled:opacity-50",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {guest ? (
        <p className="text-xs text-muted-foreground">Only {household.owner.email} can change this, because it changes what everyone sees.</p>
      ) : busy === "change" ? (
        <p role="status" className="text-xs text-muted-foreground">
          Working out your months again...
        </p>
      ) : (
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void backup()}
          className="inline-flex items-center gap-2 h-11 lg:h-9 text-sm font-medium text-primary hover:opacity-80 transition cursor-pointer disabled:opacity-50"
        >
          <Download className="size-4" />
          {busy === "backup" ? "Preparing..." : "Save a backup before changing"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </Card>
  );
}
