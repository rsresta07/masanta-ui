"use client";

import { useState } from "react";
import { Tabs } from "../../components/Tabs";
import { Card } from "../../components/Card";
import { AppShell } from "../../components/AppShell";
import { CashFlowView } from "../../components/planner/CashFlowView";
import { DebtsView } from "../../components/planner/DebtsView";
import { NetWorthView } from "../../components/planner/NetWorthView";
import { TagsView } from "../../components/planner/TagsView";
import { YearView } from "../../components/planner/YearView";
import { WhatIfView } from "../../components/planner/WhatIfView";

const TABS = [
  { key: "networth", label: "Net worth" },
  { key: "whatif", label: "What if" },
  { key: "cashflow", label: "Cash flow" },
  { key: "debts", label: "Debts" },
  { key: "tags", label: "Tags" },
  { key: "year", label: "Year" },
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
      <div className="space-y-4">
        <Tabs label="Planner" tabs={TABS} value={tab} onChange={setTab} />

        {tab === "networth" && <Card><NetWorthView /></Card>}
        {tab === "whatif" && <WhatIfView />}
        {tab === "cashflow" && <Card><CashFlowView /></Card>}
        {tab === "debts" && <DebtsView />}
        {tab === "tags" && <Card><TagsView /></Card>}
        {tab === "year" && <YearView />}
      </div>
    </AppShell>
  );
}
