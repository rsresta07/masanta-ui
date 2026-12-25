import { amountsHidden, MASK } from "./privacy";

export const BASE_CURRENCY = "NPR";

/** NPR per one unit of each currency; NPR itself is always 1. */
export type Rates = Record<string, number>;

export function normaliseCurrency(code?: string | null): string {
  const c = (code ?? "").trim().toUpperCase();
  return c === "" ? BASE_CURRENCY : c;
}

/** Converts to NPR; returns null when no rate is known for the currency. */
export function toNPR(amount: number, currency: string | undefined, rates: Rates): number | null {
  const c = normaliseCurrency(currency);
  if (c === BASE_CURRENCY) return amount;
  const r = rates[c];
  return r && r > 0 ? amount * r : null;
}

/** Converts between any two currencies via NPR; null when a rate is missing. */
export function convert(
  amount: number,
  from: string | undefined,
  to: string | undefined,
  rates: Rates,
): number | null {
  const a = normaliseCurrency(from);
  const b = normaliseCurrency(to);
  if (a === b) return amount;
  const npr = toNPR(amount, a, rates);
  if (npr === null) return null;
  if (b === BASE_CURRENCY) return npr;
  const r = rates[b];
  return r && r > 0 ? npr / r : null;
}

/** "NPR 5,000" or "USD 300.50". */
export function formatMoney(amount: number, currency?: string): string {
  const c = normaliseCurrency(currency);
  if (amountsHidden()) return `${c} ${MASK}`;
  const safe = Number.isFinite(amount) ? amount : 0;
  const digits = c === BASE_CURRENCY ? 0 : 2;
  return `${c} ${safe.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits })}`;
}

/** Currency codes to offer in a picker: NPR first, then the rest alphabetically. */
export function currencyOptions(rates: Rates): string[] {
  return [BASE_CURRENCY, ...Object.keys(rates).filter((c) => c !== BASE_CURRENCY).sort()];
}

/** Sum of balances in NPR; `missing` lists currencies that had no rate and were left out. */
export function totalInNPR(
  accounts: { amount: number; currency?: string }[],
  rates: Rates,
): { total: number; missing: string[] } {
  let total = 0;
  const missing = new Set<string>();
  for (const a of accounts) {
    const v = toNPR(a.amount, a.currency, rates);
    if (v === null) missing.add(normaliseCurrency(a.currency));
    else total += v;
  }
  return { total, missing: [...missing] };
}

/** All the money in an account: what is free plus what it holds for goals. */
export const heldIn = (a: { amount: number; in_goals?: number }) => Math.round((a.amount + (a.in_goals ?? 0)) * 100) / 100;

/** "money to spend, NPR 5,000 of it for goals" */
export function accountRole(a: { amount: number; currency?: string; savings?: boolean; in_goals?: number }): string {
  const role = a.savings ? "savings" : "money to spend";
  if (!a.in_goals) return role;
  return `${role}, ${a.amount > 0 ? formatMoney(a.in_goals, a.currency) : "all"} of it for goals`;
}
