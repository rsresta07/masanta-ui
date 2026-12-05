"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getAllAllowances,
  getBudgetWorkspace,
  getInsights,
  pickCurrentMonth,
} from "../api";
import {
  allowanceAlerts,
  bucketAlerts,
  bucketStatsFor,
  insightAlerts,
} from "../lib/alerts";
import { notificationsEnabled, notifyOnce } from "../lib/notify";

/** Renders nothing; raises a browser notification the first time a budget warning appears. */
export function SpendNotifier() {
  const { data: workspace } = useQuery({
    queryKey: ["budget-workspace"],
    queryFn: getBudgetWorkspace,
    retry: false,
  });
  const { data: allowances } = useQuery({
    queryKey: ["allowances", "all"],
    queryFn: getAllAllowances,
    retry: false,
  });
  const { data: insights } = useQuery({
    queryKey: ["insights"],
    queryFn: getInsights,
    retry: false,
  });

  useEffect(() => {
    if (!notificationsEnabled() || !workspace) return;
    const month = pickCurrentMonth(workspace.months);
    if (!month?.is_current) return;
    const alerts = [
      ...bucketAlerts(bucketStatsFor(month), month.days, month.days_left, month.id),
      ...allowanceAlerts(allowances ?? [], month.id),
      ...insightAlerts(insights),
    ];
    for (const a of alerts) notifyOnce(a.key, a.text);
  }, [workspace, allowances, insights]);

  return null;
}
