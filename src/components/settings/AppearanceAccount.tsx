"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Monitor, Moon, Sun } from "lucide-react";
import { clsx } from "clsx";
import { getMe, logoutUser } from "../../api";
import { useTheme, type Theme } from "../../lib/prefs";
import { forgetDevice } from "../../lib/push";
import { Card } from "../Card";

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/** How the app looks on this device, and who is signed in. */
export function AppearanceAccount() {
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  const { data: me } = useQuery({ queryKey: ["auth-me"], queryFn: getMe, retry: false });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-3">
        <h2 id="theme" className="text-base font-bold">
          Theme
        </h2>
        <div role="radiogroup" aria-labelledby="theme" className="grid grid-cols-3 gap-1 p-1 rounded-full bg-muted">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={theme === value}
              onClick={() => setTheme(value)}
              className={clsx(
                "flex items-center justify-center gap-2 h-11 lg:h-10 rounded-full text-sm font-medium transition cursor-pointer",
                theme === value ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">System follows your phone or laptop.</p>
      </Card>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold">Account</h2>
          <p className="text-sm truncate">{me?.name}</p>
          <p className="text-xs text-muted-foreground truncate">{me?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => forgetDevice().then(logoutUser).finally(() => queryClient.clear())}
          className="flex items-center gap-2 h-11 lg:h-10 px-5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
        >
          <LogOut className="size-4" />
          Sign out
        </button>
      </Card>
    </div>
  );
}
