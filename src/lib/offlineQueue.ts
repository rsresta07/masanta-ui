import type { EntryInput } from "../api";
import type { QuickLinePlan } from "./quickEntry";

const KEY = "offline-queue";
const DROPPED_KEY = "offline-dropped";

export interface QueuedLine {
  id: string;
  line: string;
  /** YYYY-MM-DD the person picked. */
  date: string;
  /** Sent as they are. Only lines kept by an older version have none, and are read again. */
  entries?: EntryInput[];
  tag?: QuickLinePlan["tag"];
  queuedAt: number;
}

function read<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(raw) ? (raw as T[]) : [];
  } catch {
    return [];
  }
}

export function queuedLines(): QueuedLine[] {
  return read<QueuedLine>(KEY).filter((q) => typeof q?.line === "string" && typeof q?.date === "string");
}

export function enqueueLine(line: string, date: string, entries?: EntryInput[], tag?: QuickLinePlan["tag"]): QueuedLine {
  const item: QueuedLine = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    line,
    date,
    entries,
    tag,
    queuedAt: Date.now(),
  };
  localStorage.setItem(KEY, JSON.stringify([...queuedLines(), item]));
  notifyChange();
  return item;
}

export function removeQueued(id: string): void {
  localStorage.setItem(KEY, JSON.stringify(queuedLines().filter((q) => q.id !== id)));
  notifyChange();
}

/** Lines the server could not take (bad line, no such month); kept so the person can see them. */
export function droppedLines(): { line: string; reason: string }[] {
  return read<{ line: string; reason: string }>(DROPPED_KEY);
}

export function addDropped(line: string, reason: string): void {
  localStorage.setItem(DROPPED_KEY, JSON.stringify([...droppedLines(), { line, reason }].slice(-20)));
  notifyChange();
}

export function clearDropped(): void {
  localStorage.removeItem(DROPPED_KEY);
  notifyChange();
}

const EVENT = "offline-queue-change";
function notifyChange(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}
export const QUEUE_EVENT = EVENT;
