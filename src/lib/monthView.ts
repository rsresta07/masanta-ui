export type MonthView = "now" | "next";

// Kept while the app is open, so hiding amounts, coming back or opening the forecast page does not jump to the other month.
let last: MonthView = "now";
export const lastMonthView = () => last;
export const keepMonthView = (v: MonthView) => {
  last = v;
};
