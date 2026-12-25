"use client";

import { useState } from "react";
import { Smartphone } from "lucide-react";
import { useInstall } from "../../lib/install";
import { Card } from "../Card";
import { InstallGuideSheet } from "./InstallGuideSheet";

const SNOOZED = "install-snoozed-until";
const SNOOZE_MS = 14 * 86_400_000;

/** Offers to install the app. On Home only where it surely works, and "Not now" hides it for two weeks. */
export function InstallCard({ place }: { place: "home" | "settings" }) {
  const { available, suggest, install, guide, closeGuide } = useInstall();
  const [snoozed, setSnoozed] = useState(
    () => typeof window !== "undefined" && Date.now() < Number(localStorage.getItem(SNOOZED) ?? 0),
  );
  const home = place === "home";
  const show = home ? suggest && !snoozed : available;

  return (
    <>
      {show && (
        <Card className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Smartphone className="size-5" />
          </span>
          <div className="min-w-40 flex-1">
            <h2 className="text-base font-bold">Install the app</h2>
            <p className="text-xs text-muted-foreground">Opens full screen from its own icon, also without internet.</p>
          </div>
          <div className="flex gap-2 max-sm:w-full">
            {home && (
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem(SNOOZED, String(Date.now() + SNOOZE_MS));
                  setSnoozed(true);
                }}
                className="h-11 lg:h-10 px-4 max-sm:flex-1 rounded-full text-sm font-medium text-muted-foreground hover:bg-accent active:scale-95 transition cursor-pointer"
              >
                Not now
              </button>
            )}
            <button
              type="button"
              onClick={() => void install()}
              className="h-11 lg:h-10 px-5 max-sm:flex-1 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 active:scale-95 transition cursor-pointer"
            >
              Install
            </button>
          </div>
        </Card>
      )}
      <InstallGuideSheet guide={guide} onClose={closeGuide} />
    </>
  );
}
