"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage, getNotificationPrefs, sendTestPush, setNotificationPref, type NotificationKind, type NotificationPref } from "../../api";
import { pushError, pushState, turnOffPush, turnOnPush, type PushState } from "../../lib/push";
import { useNotificationsReady } from "../../lib/useNotifications";
import { Card } from "../Card";

const KINDS: { kind: NotificationKind; label: string }[] = [
  { kind: "bills", label: "Bills, two days before and on the day" },
  { kind: "budget", label: "Needs, wants or a limit nearly used up, or unusual spending" },
  { kind: "idle", label: "Nothing added for three days" },
  { kind: "summary", label: "The month is about to end" },
];

const HINT: Record<PushState, string> = {
  on: "On for this device, also when the app is closed.",
  off: "Get a message on this device, also when the app is closed. Amounts are never in the message.",
  blocked: "Blocked for this site. Allow notifications in your browser's settings, then reload.",
  "needs-install": "On iPhone and iPad, install the app first, then open it from your Home Screen.",
  unsupported: "This browser cannot receive notifications.",
};

const PREFS_KEY = ["notification-prefs"];

/** Hidden while the server has no Firebase settings. */
export function NotificationSettings() {
  return useNotificationsReady() ? <Panel /> : null;
}

function Panel() {
  const queryClient = useQueryClient();
  const [state, setState] = useState<PushState>(pushState);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const { data: prefs } = useQuery({ queryKey: PREFS_KEY, queryFn: getNotificationPrefs, retry: false });

  const run = async (work: () => Promise<void>, explain: (err: unknown) => string) => {
    setBusy(true);
    setMessage(null);
    try {
      await work();
    } catch (err) {
      setMessage({ text: explain(err), bad: true });
    } finally {
      setBusy(false);
    }
  };
  const toggle = () =>
    run(async () => {
      if (state === "on") await turnOffPush();
      else await turnOnPush(); // asks for permission, so it must be the first thing after the tap
      setState(pushState());
    }, pushError);
  const test = () =>
    run(async () => {
      await sendTestPush();
      setMessage({ text: "Sent. It should arrive within a few seconds." });
    }, (err) => errorMessage(err, "Could not send the test."));
  const setKind = (pref: NotificationPref) =>
    run(async () => {
      await setNotificationPref(pref);
      queryClient.setQueryData<NotificationPref[]>(PREFS_KEY, (old) => old?.map((p) => (p.category === pref.category ? pref : p)));
    }, (err) => errorMessage(err, "Could not save that."));

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-base font-bold">Notifications</h2>
          <p className="text-xs text-muted-foreground">{HINT[state]}</p>
        </div>
        {(state === "on" || state === "off") && (
          <div className="flex gap-2">
            {state === "on" && (
              <button
                type="button"
                onClick={test}
                disabled={busy}
                className="h-11 lg:h-10 px-4 rounded-full text-sm font-medium text-muted-foreground hover:bg-accent active:scale-95 transition cursor-pointer disabled:opacity-50"
              >
                Send a test
              </button>
            )}
            <button
              type="button"
              onClick={toggle}
              disabled={busy}
              aria-pressed={state === "on"}
              className="h-11 lg:h-10 px-5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 active:scale-95 transition cursor-pointer disabled:opacity-50"
            >
              {state === "on" ? "Turn off" : busy ? "Turning on..." : "Turn on"}
            </button>
          </div>
        )}
      </div>
      {message && (
        <p role="status" className={message.bad ? "text-sm text-destructive" : "text-sm text-primary"}>
          {message.text}
        </p>
      )}
      {state === "on" && prefs && (
        <fieldset>
          <legend className="text-xs text-muted-foreground mb-1">Send me</legend>
          {KINDS.map(({ kind, label }) => (
            <label key={kind} className="flex items-center gap-3 min-h-11 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.find((p) => p.category === kind)?.push_enabled ?? true}
                disabled={busy}
                onChange={(e) => void setKind({ category: kind, push_enabled: e.target.checked })}
                className="size-5 shrink-0 accent-primary"
              />
              {label}
            </label>
          ))}
          <p className="text-[11px] text-muted-foreground mt-1">What you switch off here is still listed under the bell.</p>
        </fieldset>
      )}
    </Card>
  );
}
