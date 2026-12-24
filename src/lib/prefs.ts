"use client";

import { useSyncExternalStore } from "react";
import { amountsHidden, setAmountsHidden } from "./privacy";

type Listener = () => void;
const listeners = new Set<Listener>();
const subscribe = (l: Listener) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export type Theme = "system" | "light" | "dark";

const savedTheme = (): Theme => {
  const saved = localStorage.getItem("theme");
  return saved === "light" || saved === "dark" ? saved : "system";
};
const isDark = () => {
  const theme = savedTheme();
  return theme === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark";
};

/** Puts the saved look on <html>. Safe to call any time in the browser. */
export function applyPrefs(): void {
  document.documentElement.classList.toggle("dark", isDark());
  document.documentElement.classList.toggle("hide-amounts", amountsHidden());
}

function changed() {
  applyPrefs();
  listeners.forEach((l) => l());
}

/** Keeps the page in step when the device itself switches between light and dark. */
export function followDevice(): () => void {
  applyPrefs();
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", applyPrefs);
  return () => query.removeEventListener("change", applyPrefs);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, savedTheme, () => "system" as const);
  const setTheme = (next: Theme) => {
    if (next === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", next);
    changed();
  };
  return { theme, setTheme };
}

/** Shows XXXX for every amount, for when someone can see your screen. */
export function useHiddenAmounts() {
  const hidden = useSyncExternalStore(subscribe, amountsHidden, () => false);
  return {
    hidden,
    toggle: () => {
      setAmountsHidden(!amountsHidden());
      changed();
    },
  };
}
