const ENABLED_KEY = "notify-alerts";
const SEEN_KEY = "notified-keys";

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function notificationsEnabled(): boolean {
  return (
    notificationsSupported() &&
    Notification.permission === "granted" &&
    localStorage.getItem(ENABLED_KEY) === "1"
  );
}

/** Asks the browser for permission and remembers the choice. Resolves to whether alerts are on. */
export async function enableNotifications(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  const permission =
    Notification.permission === "default"
      ? await Notification.requestPermission()
      : Notification.permission;
  const on = permission === "granted";
  localStorage.setItem(ENABLED_KEY, on ? "1" : "0");
  return on;
}

export function disableNotifications(): void {
  if (typeof window !== "undefined") localStorage.setItem(ENABLED_KEY, "0");
}

export type ReminderKind = "bills" | "idle" | "summary";

/** Reminders are on by default once notifications are; each kind has its own switch. */
export function reminderEnabled(kind: ReminderKind): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(`remind-${kind}`) !== "0";
}

export function setReminderEnabled(kind: ReminderKind, on: boolean): void {
  if (typeof window !== "undefined") localStorage.setItem(`remind-${kind}`, on ? "1" : "0");
}

const LAST_ENTRY_KEY = "last-entry-at";

/** Call after saving an entry; the idle reminder counts days from here. */
export function markEntryNow(): void {
  if (typeof window !== "undefined") localStorage.setItem(LAST_ENTRY_KEY, String(Date.now()));
}

/** When an entry was last saved on this device; the first call starts the clock so a new install is not nagged. */
export function lastEntryAt(): number | null {
  if (typeof window === "undefined") return null;
  const raw = Number(localStorage.getItem(LAST_ENTRY_KEY));
  if (Number.isFinite(raw) && raw > 0) return raw;
  markEntryNow();
  return null;
}

/** Shows a notification once per key (per device), so a warning is not repeated on every page load. */
export function notifyOnce(key: string, body: string, title = "Budget alert"): void {
  if (!notificationsEnabled()) return;
  let seen: string[] = [];
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    if (Array.isArray(raw)) seen = raw.filter((x): x is string => typeof x === "string");
  } catch {
    seen = [];
  }
  if (seen.includes(key)) return;
  new Notification(title, { body });
  localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, key].slice(-200)));
}
