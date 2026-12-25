import type { BudgetPrediction, CategoryPrediction, Outlook } from "../api";
import { formatNPR } from "./format";

/** How far to trust the forecast, in words a person would use. */
export function trustText(p: BudgetPrediction): { label: string; detail: string } {
  if (typeof p.accuracy_pct !== "number") {
    return {
      label: "First guess",
      detail: `Based on ${p.months_analyzed} ${p.months_analyzed === 1 ? "month" : "months"}. It gets better as you record more.`,
    };
  }
  const off = Math.max(0, Math.round(100 - p.accuracy_pct));
  const label = off <= 15 ? "Usually close" : off <= 30 ? "Fair guess" : "Rough guess";
  return { label, detail: `Forecasts for past months were off by about ${off}% on average.` };
}

/** One short reason for a category's figure. */
export function categoryReason(c: CategoryPrediction): string {
  if ((c.planned ?? 0) > 0) return `Includes ${formatNPR(c.planned ?? 0)} you planned`;
  if (c.known_bill) return "Regular bill";
  const usual = c.average_amount;
  if (usual <= 0) return "New lately";
  const diff = (c.predicted_amount - usual) / usual;
  const season = c.seasonal_factor ?? 0;
  if (season > 1.05 && diff > 0.1) return "Higher around this time every year";
  if (season > 0 && season < 0.95 && diff < -0.1) return "Lower around this time every year";
  if (diff > 0.1) return `Up from your usual ${formatNPR(usual)}`;
  if (diff < -0.1) return `Down from your usual ${formatNPR(usual)}`;
  return "About the same as usual";
}

/** What Dashain and Tihar do to next month's figure; "" when there is nothing to say. */
export function festivalNote(p: BudgetPrediction): string {
  if (p.festival) {
    return (p.festival_extra ?? 0) > 0
      ? `${p.festival}: ${formatNPR(p.festival_extra ?? 0)} is added, going by past years.`
      : `${p.festival} is that month. There is no past season to go by yet, so plan the extra costs below.`;
  }
  return (p.festival_left_out ?? 0) > p.average_monthly_expense * 0.05
    ? "Extra Dashain and Tihar spending is left out, since it won't repeat."
    : "";
}

export interface OutlookText {
  tone: "good" | "warn" | "bad" | "muted";
  headline: string;
}

export function outlookText(o: Outlook): OutlookText {
  const gap = o.projected - o.limit;
  const against = o.budget > 0 ? `your ${formatNPR(o.budget)} budget` : "the money you'll have";
  if (o.budget > 0 && o.spent > o.budget) {
    return { tone: "bad", headline: `You are ${formatNPR(o.spent - o.budget)} over your budget` };
  }
  switch (o.status) {
    case "over":
      return { tone: "warn", headline: `You'll likely end ${formatNPR(gap)} over ${against}` };
    case "tight":
      return { tone: "warn", headline: `It will be close to ${against}` };
    case "good":
      return { tone: "good", headline: `On track to stay within ${against}` };
    default:
      return { tone: "muted", headline: "Too early to say how this month will end" };
  }
}

/** What can go out each day, counted twice: from the money in the accounts and from the budget (null without one). */
export function dailyParts(o: Outlook, left: number) {
  const days = Math.max(1, o.days_left);
  const planned = o.planned ?? 0;
  const part = (room: number) => ({ left: Math.max(0, room), perDay: Math.max(0, room) / days });
  return { accounts: part(left - o.kept_back - planned), budget: o.budget > 0 ? part(o.budget - o.spent - planned) : null };
}
