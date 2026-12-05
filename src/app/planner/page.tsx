"use client";

import { useState } from "react";
import { AppShell } from "../../components/AppShell";
import { CashFlowView } from "../../components/planner/CashFlowView";
import { DebtsView } from "../../components/planner/DebtsView";
import { NetWorthView } from "../../components/planner/NetWorthView";
import { TagsView } from "../../components/planner/TagsView";
import { WhatIfView } from "../../components/planner/WhatIfView";

const TABS = [
  { key: "networth", label: "Net worth" },
  { key: "whatif", label: "What if" },
  { key: "cashflow", label: "Cash flow" },
  { key: "debts", label: "Debts" },
  { key: "tags", label: "Tags" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export default function PlannerPage() {
  const [tab, setTab] = useState<TabKey>(() => {
    if (typeof window === "undefined") return "networth";
    const t = new URLSearchParams(window.location.search).get("tab");
    return TABS.some((x) => x.key === t) ? (t as TabKey) : "networth";
  });

  return (
    <AppShell
      title="Planner"
      subtitle="See where your money is heading and try changes before you make them."
    >
      <div className="space-y-8">
        <div className="flex gap-1 p-1 rounded-lg bg-muted overflow-x-auto max-w-full w-fit">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`h-9 px-4 rounded-md text-sm font-medium transition cursor-pointer shrink-0 ${
                tab === t.key
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "networth" && <NetWorthView />}
        {tab === "whatif" && <WhatIfView />}
        {tab === "cashflow" && <CashFlowView />}
        {tab === "debts" && <DebtsView />}
        {tab === "tags" && <TagsView />}
      </div>
    </AppShell>
  );
}
