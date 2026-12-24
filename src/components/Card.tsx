import type { ComponentProps } from "react";
import { clsx } from "clsx";

/** The one container of the app: a soft rounded surface that groups things belonging together. */
export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={clsx("rounded-2xl bg-card text-card-foreground p-5", className)} {...props} />;
}
