import type { BudgetMonth } from "../api";
import { BS_MONTH_NAMES } from "./format";
import { splitExpenses } from "./money";

export type YearBasis = "bs" | "fiscal";

/** Nepal's fiscal year runs Shrawan to Ashadh; the calendar year runs Baisakh to Chaitra. */
const FISCAL_START_INDEX = 3;

export function parseMonthName(name: string): { year: number; index: number } | null {
  const [label, yearText] = name.split(" ");
  const index = BS_MONTH_NAMES.findIndex((m) => m.toLowerCase() === (label ?? "").toLowerCase());
  const year = Number(yearText);
  return index < 0 || !Number.isFinite(year) ? null : { year, index };
}

/** The year a month belongs to: `key` is the BS year in which that year starts. */
export function yearOf(name: string, basis: YearBasis): { key: number; label: string } | null {
  const m = parseMonthName(name);
  if (!m) return null;
  if (basis === "bs") return { key: m.year, label: String(m.year) };
  const start = m.index >= FISCAL_START_INDEX ? m.year : m.year - 1;
  return { key: start, label: `${start}/${String((start + 1) % 100).padStart(2, "0")}` };
}

export interface YearRow {
  name: string;
  income: number;
  spent: number;
  saved: number;
  left: number;
}

export interface YearSummary {
  key: number;
  label: string;
  rows: YearRow[];
  income: number;
  spent: number;
  saved: number;
  left: number;
  byBucket: Record<string, number>;
  topCategories: { category: string; bucket: string; total: number }[];
  incomeSources: { source: string; total: number }[];
}

/** Totals for each year found in the months, newest year first. Carry-over is not counted as income. */
export function summariseYears(months: BudgetMonth[], basis: YearBasis): YearSummary[] {
  const years = new Map<number, YearSummary>();
  const cats = new Map<number, Map<string, { category: string; bucket: string; total: number }>>();
  const sources = new Map<number, Map<string, number>>();
  for (const m of months) {
    const y = yearOf(m.name, basis);
    if (!y) continue;
    let s = years.get(y.key);
    if (!s) {
      s = {
        key: y.key,
        label: y.label,
        rows: [],
        income: 0,
        spent: 0,
        saved: 0,
        left: 0,
        byBucket: { Fundamentals: 0, "Fun Bucket": 0, "Future You": 0 },
        topCategories: [],
        incomeSources: [],
      };
      years.set(y.key, s);
      cats.set(y.key, new Map());
      sources.set(y.key, new Map());
    }
    const { spent, saved } = splitExpenses(m.expenses);
    const income = m.total_net_income;
    s.rows.push({ name: m.name, income, spent, saved, left: income - spent - saved });
    s.income += income;
    s.spent += spent;
    s.saved += saved;
    for (const e of m.expenses ?? []) {
      s.byBucket[e.bucket] = (s.byBucket[e.bucket] ?? 0) + e.amount;
      const key = `${e.bucket}|${e.category.toLowerCase()}`;
      const c = cats.get(y.key)!;
      const row = c.get(key) ?? { category: e.category, bucket: e.bucket, total: 0 };
      row.total += e.amount;
      c.set(key, row);
    }
    for (const i of m.incomes ?? []) {
      const src = sources.get(y.key)!;
      src.set(i.source, (src.get(i.source) ?? 0) + i.amount);
    }
  }
  const out = [...years.values()];
  for (const s of out) {
    s.left = s.income - s.spent - s.saved;
    s.rows.sort((a, b) => monthOrder(a.name) - monthOrder(b.name));
    s.topCategories = [...cats.get(s.key)!.values()].sort((a, b) => b.total - a.total);
    s.incomeSources = [...sources.get(s.key)!.entries()]
      .map(([source, total]) => ({ source, total }))
      .sort((a, b) => b.total - a.total);
  }
  return out.sort((a, b) => b.key - a.key);
}

function monthOrder(name: string): number {
  const m = parseMonthName(name);
  return m ? m.year * 12 + m.index : 0;
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** A plain CSV of the year: monthly totals, then every category total. */
export function yearToCSV(y: YearSummary): string {
  const lines = [
    `Year,${csvCell(y.label)}`,
    "",
    "Month,Income,Spent,Saved (Future You),Left",
    ...y.rows.map((r) => [r.name, r.income, r.spent, r.saved, r.left].map(csvCell).join(",")),
    ["Total", y.income, y.spent, y.saved, y.left].map(csvCell).join(","),
    "",
    "Income source,Total",
    ...y.incomeSources.map((s) => [s.source, s.total].map(csvCell).join(",")),
    "",
    "Category,Bucket,Total",
    ...y.topCategories.map((c) => [c.category, c.bucket, c.total].map(csvCell).join(",")),
  ];
  return lines.join("\n");
}
