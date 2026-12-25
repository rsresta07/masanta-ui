"use client";

import { useQuery } from "@tanstack/react-query";
import { getPushConfig, getUnreadCount } from "../api";

const UNREAD_EVERY_MS = 5 * 60_000;
export const UNREAD_KEY = ["notifications", "unread"];

/** Whether the server can send notifications. Until it says yes, nothing about them is shown. */
export function useNotificationsReady(): boolean {
  const { data } = useQuery({ queryKey: ["push-config"], queryFn: getPushConfig, retry: false, staleTime: Infinity });
  return data?.enabled ?? false;
}

export function useUnread(): number {
  const { data } = useQuery({ queryKey: UNREAD_KEY, queryFn: getUnreadCount, retry: false, refetchInterval: UNREAD_EVERY_MS });
  return data ?? 0;
}
