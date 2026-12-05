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

/** Shows a notification once per key (per device), so a warning is not repeated on every page load. */
export function notifyOnce(key: string, body: string): void {
  if (!notificationsEnabled()) return;
  let seen: string[] = [];
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    if (Array.isArray(raw)) seen = raw.filter((x): x is string => typeof x === "string");
  } catch {
    seen = [];
  }
  if (seen.includes(key)) return;
  new Notification("Budget alert", { body });
  localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, key].slice(-200)));
}
