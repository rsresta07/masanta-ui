import type { EntryKind, Transaction } from "../api";

/** What the person picks. "saving" is stored as an expense in the savings bucket, but is never called spending. */
export type EntryType = EntryKind | "saving";

export const ENTRY_SHEET_EVENT = "open-entry-sheet";

export interface EntrySheetRequest {
  kind?: EntryType;
  /** YYYY-MM-DD to start from; today when left out. */
  date?: string;
  /** Set to change an existing entry instead of adding one. */
  entry?: Transaction;
}

const open = (detail: EntrySheetRequest) => {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(ENTRY_SHEET_EVENT, { detail }));
};

/** Opens the add sheet from anywhere, optionally on a given tab. */
export const openQuickAdd = (kind?: EntryType, date?: string): void => open({ kind, date });

/** Opens the same sheet filled with an existing entry. */
export const openEntry = (entry: Transaction): void => open({ entry });
