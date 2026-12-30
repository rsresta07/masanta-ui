"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  Compass,
  Eye,
  EyeOff,
  FileUp,
  HandCoins,
  History,
  Home,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Plus,
  Receipt,
  Settings,
  Tags,
  Target,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "./Logo";
import { clsx } from "clsx";
import { getMe } from "../api";
import { followDevice, useHiddenAmounts } from "../lib/prefs";
import { openQuickAdd } from "../lib/quickAddEvent";
import { Login } from "./Login";
import { ConfirmSheet } from "./ConfirmSheet";
import { EyeButton } from "./EyeButton";
import { EntrySheet } from "./EntrySheet";
import { OfflineSync } from "./OfflineSync";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { AppLaunch } from "./pwa/AppLaunch";
import { NotificationBell } from "./pwa/NotificationBell";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  hint?: string;
}

const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/transactions", label: "Transactions", icon: Receipt },
  { href: "/workbook", label: "Budget", icon: PieChart },
];

/** The last one in the mobile bar: a page that lists the rest of the app. */
const MORE: NavItem = { href: "/more", label: "More", icon: Menu };

/** Everything that is not in the mobile bar; the More page lists these. */
const MORE_NAV: NavItem[] = [
  { href: "/savings", label: "Goals", icon: Target, hint: "What you are saving for" },
  { href: "/loans", label: "Lent and borrowed", icon: HandCoins, hint: "Who owes you, and whom you owe" },
  { href: "/charts", label: "Insights", icon: BarChart3, hint: "Charts of where money goes" },
  { href: "/history", label: "Past months", icon: History, hint: "See or fix earlier months" },
  { href: "/planner", label: "Planner", icon: Compass, hint: "Upcoming bills, debts, net worth" },
  { href: "/categories", label: "Categories", icon: Tags, hint: "Icons, colors and types" },
  { href: "/import", label: "Import data", icon: FileUp, hint: "Cashew, bank CSV or Excel" },
  { href: "/settings", label: "Settings", icon: Settings, hint: "Accounts, bills, limits, theme, sign out" },
];

/** The groups on the More page. */
export const MORE_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "Your money", items: MORE_NAV.slice(0, 2) },
  { label: "Look back and ahead", items: MORE_NAV.slice(2, 5) },
  { label: "Set up", items: MORE_NAV.slice(5) },
];

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "", items: [...MAIN_NAV, MORE_NAV[0], MORE_NAV[1]] },
  { label: "Look back", items: [MORE_NAV[2], MORE_NAV[3]] },
  { label: "Manage", items: MORE_NAV.slice(4) },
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
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const { hidden, toggle: toggleHidden } = useHiddenAmounts();

  const {
    data: me,
    isLoading: authLoading,
    isError: authError,
  } = useQuery({ queryKey: ["auth-me"], queryFn: getMe, retry: false });

  useEffect(followDevice, []);

  // Alt+B hides the amounts, handy when someone walks up behind you.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "b") toggleHidden();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleHidden]);

  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background text-muted-foreground text-sm">
        Opening your budget...
      </div>
    );
  }

  if (authError || !me?.user_id) {
    return <Login onLoginSuccess={() => queryClient.invalidateQueries({ queryKey: ["auth-me"] })} />;
  }

  const inBar = [...MAIN_NAV, MORE].some((i) => i.href === pathname);
  /** The item of the navigation this page is under. */
  const section = pathname.startsWith("/workbook/") ? "/workbook" : pathname;
  const inMainNav = MAIN_NAV.some((i) => i.href === section);
  const sideButton = clsx(
    "w-full flex items-center gap-3 h-10 px-4 rounded-full text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors cursor-pointer",
    collapsed && "justify-center px-0",
  );
  const mobileTab = (active: boolean) =>
    clsx(
      "flex flex-col items-center justify-center gap-1 min-h-11 transition-colors active:bg-muted/50",
      active ? "text-primary" : "text-muted-foreground",
    );
  const mobileLink = (item: NavItem, active: boolean) => {
    const Icon = item.icon;
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={mobileTab(active)}>
        <Icon className="size-5" />
        <span className="text-[11px] font-medium leading-none">{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="min-h-dvh flex bg-background text-foreground">
      <aside
        className={clsx(
          "hidden lg:flex flex-col shrink-0 bg-sidebar text-sidebar-foreground transition-all duration-200 sticky top-0 h-dvh",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <div className="h-14 flex items-center justify-between px-4">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2.5 text-sm font-bold tracking-tight">
              <Logo className="h-5 w-6 text-sidebar-primary shrink-0" />
              <span className="truncate">Masanta</span>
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
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 p-2 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label || "main"} className="space-y-1">
              {group.label && !collapsed && (
                <p className="px-3 pb-1 text-xs text-muted-foreground">{group.label}</p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "flex items-center gap-3 h-11 px-4 rounded-full text-sm font-medium transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-primary font-bold"
                        : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    <Icon className="size-5 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-2 border-t border-sidebar-border space-y-1">
          <button type="button" onClick={toggleHidden} title="Alt+B" aria-pressed={hidden} className={sideButton}>
            {hidden ? <EyeOff className="size-5 shrink-0" /> : <Eye className="size-5 shrink-0" />}
            {!collapsed && <span>{hidden ? "Show amounts" : "Hide amounts"}</span>}
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <WorkspaceSwitcher />
        <header className="hidden lg:flex min-h-14 items-center justify-between gap-4 px-8 bg-background/85 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="text-lg font-bold truncate">{title}</h1>
            {subtitle && <span className="text-xs text-muted-foreground truncate">{subtitle}</span>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {actions}
            <NotificationBell className="-mr-2" />
          </div>
        </header>

        <header className="app-chrome lg:hidden flex min-h-14 pt-[env(safe-area-inset-top)] items-center justify-between gap-2 px-4 bg-background/85 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-1 min-w-0">
            {!inBar && (
              <button
                type="button"
                onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
                aria-label="Back"
                className="-ml-3 flex items-center justify-center size-11 rounded-md text-muted-foreground active:bg-muted/50"
              >
                <ArrowLeft className="size-5" />
              </button>
            )}
            <h1 className="text-base font-bold truncate">{title}</h1>
          </div>
          <div className="flex shrink-0 -mr-3">
            <NotificationBell />
            {/* Home has the same button next to its big amount. */}
            {pathname !== "/" && <EyeButton />}
          </div>
        </header>

        <main className="page-in flex-1 w-full max-w-6xl mx-auto px-4 py-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:px-8 lg:py-8 lg:pb-24">
          {actions && <div className="lg:hidden flex flex-wrap items-center gap-2 mb-6">{actions}</div>}
          {children}
        </main>
      </div>

      <nav
        aria-label="Primary navigation"
        className="app-chrome lg:hidden fixed bottom-0 inset-x-0 z-30 pb-[env(safe-area-inset-bottom)] bg-card/95 shadow-lg backdrop-blur-md"
      >
        <div className="grid grid-cols-5 h-16">
          {mobileLink(MAIN_NAV[0], pathname === "/")}
          {mobileLink(MAIN_NAV[1], pathname === MAIN_NAV[1].href)}
          <button
            type="button"
            onClick={() => openQuickAdd()}
            aria-label="Add spending or income"
            className="flex items-center justify-center cursor-pointer"
          >
            <span className="flex items-center justify-center size-12 rounded-2xl bg-primary text-primary-foreground shadow-md active:scale-95 transition">
              <Plus className="size-6" />
            </span>
          </button>
          {mobileLink(MAIN_NAV[2], section === MAIN_NAV[2].href)}
          {mobileLink(MORE, !inMainNav)}
        </div>
      </nav>

      <EntrySheet />
      <ConfirmSheet />
      <OfflineSync />
      <AppLaunch />
    </div>
  );
}
