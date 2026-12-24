const KEY = "hide-amounts";

/** What is shown in place of a figure while amounts are hidden. */
export const MASK = "XXXX";

let hidden: boolean | undefined;

/** Read by every money formatter, so a hidden figure is never put on the page at all. */
export function amountsHidden(): boolean {
  if (typeof window === "undefined") return false;
  hidden ??= localStorage.getItem(KEY) === "1";
  return hidden;
}

export function setAmountsHidden(value: boolean): void {
  hidden = value;
  localStorage.setItem(KEY, value ? "1" : "0");
}
