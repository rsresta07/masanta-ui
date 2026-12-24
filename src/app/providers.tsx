"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Fragment, useState, type ReactNode } from "react";
import { useHiddenAmounts } from "../lib/prefs";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const { hidden } = useHiddenAmounts();
  // Formatters read the hide setting themselves, so everything is drawn afresh when it changes.
  return (
    <QueryClientProvider client={queryClient}>
      <Fragment key={hidden ? "hidden" : "shown"}>{children}</Fragment>
    </QueryClientProvider>
  );
}
