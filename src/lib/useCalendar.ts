"use client";

import { useQuery } from "@tanstack/react-query";
import { getBudgetWorkspace } from "../api";
import type { Calendar } from "./bs";

/** Whether this budget runs by Nepali or English months. Read from the workspace every page already has. */
export function useCalendar(): Calendar {
  const { data } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false, staleTime: Infinity });
  return data?.calendar ?? "nepali";
}
