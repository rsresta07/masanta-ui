/** How a loan stands, for lists: "settled", "not back yet", or how much is missing. Empty for money given back, or when not known. */
export function loanState(e: { kind: string; amount: number; linked: boolean; still_open?: number }, money: (v: number) => string): string {
  if ((e.kind !== "lent" && e.kind !== "borrowed") || e.amount < 0) return "";
  if (!e.linked) return "settled"; // from an import, where it was already closed
  if (e.still_open === undefined) return ""; // an older API does not say
  if (e.still_open < 0.005) return "settled";
  const rest = e.kind === "lent" ? "not back yet" : "not paid back yet";
  return e.still_open < e.amount - 0.004 ? `${money(e.still_open)} ${rest}` : rest;
}

/** Lent or borrowed money that has not (all) come back: blue in lists. Settled loans and money given back are grey. */
export const loanIsOpen = (e: { amount: number; linked: boolean; still_open?: number }): boolean => e.linked && e.amount > 0 && (e.still_open ?? 0) >= 0.005;
