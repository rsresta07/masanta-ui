import type { RepeatUnit } from "../api";
import { REPEAT_UNITS } from "../lib/repeat";
import { ChipRow } from "./ChipRow";

export interface CustomDraft {
  every: string;
  unit: RepeatUnit;
}
export const FIRST_DRAFT: CustomDraft = { every: "2", unit: "week" };

const MOST: Record<RepeatUnit, number> = { day: 365, week: 52, month: 60, year: 10 };

/** What is wrong with the number, or nothing. The API has the same limits. */
export const draftProblem = ({ every, unit }: CustomDraft): string => {
  const n = Number(every);
  return Number.isInteger(n) && n >= 1 && n <= MOST[unit] ? "" : `Enter a whole number from 1 to ${MOST[unit]} for "Every how many?".`;
};

/** "Every 2 weeks": how often a custom rule comes back. */
export function CustomRepeat({ value, onChange }: { value: CustomDraft; onChange: (d: CustomDraft) => void }) {
  return (
    <div className="min-w-0 w-full space-y-3">
      <label className="block space-y-1">
        <span className="block text-xs text-muted-foreground">Every how many?</span>
        <input
          type="text"
          inputMode="numeric"
          value={value.every}
          onChange={(e) => onChange({ ...value, every: e.target.value })}
          className="field-box w-full h-11 px-3 rounded-lg bg-background border border-input text-base lg:text-sm tabular-nums"
        />
      </label>
      <ChipRow label="Days, weeks, months or years?" options={REPEAT_UNITS} value={value.unit} onChange={(unit) => onChange({ ...value, unit })} />
    </div>
  );
}
