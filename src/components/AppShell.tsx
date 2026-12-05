"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  TrendingUp,
  CalendarRange,
  Receipt,
  Target,
  BarChart3,
  Tags,
  History,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Eye,
  EyeOff,
  LogOut,
  Wallet,
  Compass,
} from "lucide-react";
import { clsx } from "clsx";
import { getMe, logoutUser } from "../api";
import { Login } from "./Login";
import { QuickActionFab } from "./QuickActionFab";
import { SpendNotifier } from "./SpendNotifier";

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Prediction", icon: TrendingUp },
  { href: "/workbook", label: "Workbook", icon: CalendarRange },
  { href: "/history", label: "History", icon: History },
  { href: "/transactions", label: "Transactions", icon: Receipt },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/savings", label: "Savings", icon: Target },
  { href: "/charts", label: "Charts", icon: BarChart3 },
  { href: "/planner", label: "Planner", icon: Compass },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const MOBILE_NAV_ITEMS = [
  DESKTOP_NAV_ITEMS[0],
  DESKTOP_NAV_ITEMS[1],
  DESKTOP_NAV_ITEMS[2],
  DESKTOP_NAV_ITEMS[4],
  DESKTOP_NAV_ITEMS[6],
];

interface AppShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function AppShell({ title, subtitle, actions, children }: AppShellProps) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [collapsed, setCollapsed] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    return localStorage.getItem("theme") === "dark" ? "dark" : "light";
  });

  const [hidden, setHidden] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("hide-amounts") === "1";
  });

  const {
    data: me,
    isLoading: authLoading,
    isError: authError,
  } = useQuery({
    queryKey: ["auth-me"],
    queryFn: getMe,
    retry: false,
  });

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    if (typeof window !== "undefined") {
      localStorage.setItem("theme", theme);
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("hide-amounts", hidden);
    localStorage.setItem("hide-amounts", hidden ? "1" : "0");
  }, [hidden]);

  // Alt+B toggles the blur, handy when someone walks up behind you.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "b") setHidden((h) => !h);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleLogout = async () => {
    try {
      await logoutUser();
    } finally {
      queryClient.clear();
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background text-muted-foreground text-sm">
        Checking session...
      </div>
    );
  }

  if (authError || !me?.user_id) {
    return (
      <Login
        onLoginSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["auth-me"] });
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh flex bg-background text-foreground">
      <SpendNotifier />
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={clsx(
          "hidden lg:flex flex-col shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-200 sticky top-0 h-dvh",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <div className="h-14 flex items-center justify-between px-4 border-b border-sidebar-border">
          {!collapsed && (
            <Link
              href="/"
              className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-sidebar-foreground"
            >
              <Wallet className="size-5 text-sidebar-primary shrink-0" />
              <span className="truncate">Budget Predictor</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={clsx(
              "flex items-center justify-center size-8 rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors cursor-pointer",
              collapsed && "mx-auto",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={clsx(
                  "flex items-center gap-3 h-10 px-3 rounded-md text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-primary"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  collapsed && "justify-center px-0",
                )}
              >
                <Icon className="size-5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-2 border-t border-sidebar-border space-y-1">
          <button
            type="button"
            onClick={() => setHidden((h) => !h)}
            title="Hide amounts (Alt+B)"
            aria-pressed={hidden}
            className={clsx(
              "w-full flex items-center gap-3 h-10 px-3 rounded-md text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors cursor-pointer",
              collapsed && "justify-center px-0",
            )}
          >
            {hidden ? <EyeOff className="size-5 shrink-0" /> : <Eye className="size-5 shrink-0" />}
            {!collapsed && <span>{hidden ? "Show amounts" : "Hide amounts"}</span>}
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className={clsx(
              "w-full flex items-center gap-3 h-10 px-3 rounded-md text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors cursor-pointer",
              collapsed && "justify-center px-0",
            )}
          >
            {theme === "dark" ? (
              <Sun className="size-5 shrink-0" />
            ) : (
              <Moon className="size-5 shrink-0" />
            )}
            {!collapsed && (
              <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
            )}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className={clsx(
              "w-full flex items-center gap-3 h-10 px-3 rounded-md text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer",
              collapsed && "justify-center px-0",
            )}
          >
            <LogOut className="size-5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Sticky Topbar */}
        <header className="hidden lg:flex h-14 items-center justify-between px-8 border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="text-lg font-bold text-foreground text-balance truncate">
              {title}
            </h1>
            {subtitle && (
              <span className="text-xs text-muted-foreground truncate">
                {subtitle}
              </span>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>

        {/* Mobile Sticky Topbar */}
        <header className="lg:hidden flex h-14 pt-[env(safe-area-inset-top)] items-center justify-between px-4 border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-30">
          <div className="min-w-0">
            <h1 className="text-base font-bold text-foreground text-balance truncate">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-1">
            <Link
              href="/planner"
              aria-label="Planner"
              className={clsx(
                "flex items-center justify-center min-h-11 min-w-11 rounded-md active:bg-muted/50",
                pathname === "/planner"
                  ? "text-primary"
                  : "text-muted-foreground",
              )}
            >
              <Compass className="size-5" />
            </Link>
            <button
              type="button"
              onClick={() => setHidden((h) => !h)}
              aria-label="Hide amounts"
              aria-pressed={hidden}
              className="flex items-center justify-center min-h-11 min-w-11 rounded-md text-muted-foreground active:bg-muted/50 cursor-pointer"
            >
              {hidden ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              aria-label="Toggle theme"
              className="flex items-center justify-center min-h-11 min-w-11 rounded-md text-muted-foreground active:bg-muted/50 cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="size-5" />
              ) : (
                <Moon className="size-5" />
              )}
            </button>
          </div>
        </header>

        {/* Page Canvas */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 pb-24 lg:px-8 lg:py-8 lg:pb-12">
          {actions && (
            <div className="lg:hidden flex flex-wrap items-center gap-2 mb-6">
              {actions}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 items) */}
      <nav
        aria-label="Primary navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 pb-[env(safe-area-inset-bottom)] border-t border-border bg-background/80 backdrop-blur-md grid grid-cols-5"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "flex flex-col items-center justify-center gap-0.5 min-w-11 min-h-11 transition-colors active:bg-muted/50",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              <span className="text-[11px] font-medium leading-none">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      <QuickActionFab />
    </div>
  );
}
