import type { EntryKind, Transaction } from "../api";

export const ENTRY_SHEET_EVENT = "open-entry-sheet";

export interface EntrySheetRequest {
  kind?: EntryKind;
  /** YYYY-MM-DD to start from; today when left out. */
  date?: string;
  /** Set to change an existing entry instead of adding one. */
  entry?: Transaction;
}

const open = (detail: EntrySheetRequest) => {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(ENTRY_SHEET_EVENT, { detail }));
};

/** Opens the add sheet from anywhere, optionally on a given tab. */
export const openQuickAdd = (kind?: EntryKind, date?: string): void => open({ kind, date });

/** Opens the same sheet filled with an existing entry. */
export const openEntry = (entry: Transaction): void => open({ entry });
