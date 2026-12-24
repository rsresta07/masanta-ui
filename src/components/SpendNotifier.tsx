"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchAllPages,
  getRecurringItems,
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
import { lastEntryAt, notificationsEnabled, notifyOnce, reminderEnabled } from "../lib/notify";
import { billReminders, idleReminder, monthEndSummary } from "../lib/reminders";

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

  const { data: recurring } = useQuery({
    queryKey: ["recurring", "all"],
    queryFn: () => fetchAllPages(getRecurringItems),
    retry: false,
  });

  useEffect(() => {
    if (!notificationsEnabled() || !workspace) return;
    const month = pickCurrentMonth(workspace.months);
    const now = new Date();
    if (reminderEnabled("bills")) {
      for (const r of billReminders(recurring ?? [], now)) notifyOnce(r.key, r.text, "Bill due");
    }
    if (reminderEnabled("idle")) {
      const r = idleReminder(lastEntryAt(), now);
      if (r) notifyOnce(r.key, r.text, "Budget reminder");
    }
    if (reminderEnabled("summary") && month) {
      const r = monthEndSummary(month);
      if (r) notifyOnce(r.key, r.text, "Month ending");
    }
  }, [workspace, recurring]);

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
