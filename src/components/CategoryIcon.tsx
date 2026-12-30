"use client";

import { ArrowLeftRight } from "lucide-react";
import { clsx } from "clsx";
import { useQuery } from "@tanstack/react-query";
import { getBudgetWorkspace, type CategoryLook } from "../api";
import { lookOf, type Look } from "../lib/look";

const SIZES = {
  sm: "size-8 text-base",
  md: "size-10 text-xl",
  lg: "size-12 text-2xl",
} as const;

const NO_LOOKS: CategoryLook[] = [];

/** Saved category looks; shares the workspace request every page already makes. */
export function useLooks(): CategoryLook[] {
  const { data } = useQuery({ queryKey: ["budget-workspace"], queryFn: getBudgetWorkspace, retry: false });
  return data?.looks ?? NO_LOOKS;
}

/** The round icon that stands for a category. Decorative: the name is always written next to it. */
export function CategoryIcon({
  name,
  look,
  size = "md",
  transfer = false,
  square = false,
}: {
  name: string;
  look?: Look;
  size?: keyof typeof SIZES;
  transfer?: boolean;
  /** A tile with round corners, for a grid. */
  square?: boolean;
}) {
  const looks = useLooks();
  if (transfer) {
    return (
      <span aria-hidden className={clsx("flex shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground", SIZES[size])}>
        <ArrowLeftRight className="size-[45%]" />
      </span>
    );
  }
  const { icon, color } = look ?? lookOf(name, looks);
  return (
    <span
      aria-hidden
      className={clsx("flex shrink-0 items-center justify-center leading-none", square ? "rounded-lg" : "rounded-full", SIZES[size])}
      style={{ backgroundColor: `color-mix(in oklab, ${color} 28%, var(--card))` }}
    >
      {icon}
    </span>
  );
}
