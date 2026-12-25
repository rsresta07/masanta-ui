"use client";

import { useEffect, useEffectEvent, useId, useRef, type ReactNode } from "react";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { X } from "lucide-react";
import { clsx } from "clsx";
import { pushLayer } from "../lib/backStack";

const DESKTOP = "(min-width: 1024px)";
const CLOSE_DISTANCE = 110;
const CLOSE_SPEED = 600;
/** Wait this long before opening a sheet from another one, so the first one's history step goes first. */
export const SHEET_CLOSE_MS = 300;

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Shown at the top, and the name screen readers announce. */
  title: string;
  subtitle?: ReactNode;
  /** The content brings its own heading. */
  bare?: boolean;
  /** Laptop only: a centered dialog, or a panel right above the + button. */
  desktop?: "dialog" | "corner";
  className?: string;
  children: ReactNode;
}

/**
 * The only overlay of the app. Phones: slides up from the bottom, closes by swiping down, tapping
 * outside, or Back. Laptops: a dialog or corner panel, closed with Escape.
 */
export function Sheet({ open, onClose, ...rest }: SheetProps) {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    if (window.matchMedia(DESKTOP).matches) return () => window.removeEventListener("keydown", onKey);
    const release = pushLayer(() => close());
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = before;
      release();
    };
  }, [open]);

  return <AnimatePresence>{open && <Panel onClose={onClose} {...rest} />}</AnimatePresence>;
}

function Panel({ onClose, title, subtitle, bare, desktop = "dialog", className, children }: Omit<SheetProps, "open">) {
  const drag = useDragControls();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  // Keyboard and screen reader users land in the sheet, and return to where they were.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!panel.current?.contains(before)) panel.current?.focus({ preventScroll: true });
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  const corner = desktop === "corner";
  return (
    <div className={clsx("fixed inset-0 z-50 flex items-end", corner ? "lg:block" : "lg:items-center lg:justify-center lg:p-4")}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        className={clsx("absolute inset-0 bg-black/40", corner && "lg:bg-black/20")}
      />
      <motion.div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={bare ? undefined : titleId}
        aria-label={bare ? title : undefined}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > CLOSE_DISTANCE || info.velocity.y > CLOSE_SPEED) onClose();
        }}
        className={clsx(
          "relative w-full max-h-[94dvh] flex flex-col rounded-t-3xl bg-popover text-popover-foreground shadow-lg outline-none",
          corner
            ? "lg:absolute lg:bottom-24 lg:right-6 lg:w-[46rem] lg:max-h-[calc(100dvh-7rem)] lg:rounded-3xl"
            : "lg:max-w-md lg:max-h-[90dvh] lg:rounded-3xl",
          className,
        )}
      >
        {/* Swiping starts here, so scrolling the content never closes the sheet by accident. */}
        <div onPointerDown={(e) => drag.start(e)} className="shrink-0 touch-none">
          <div className="lg:hidden py-2.5">
            <div className="h-1 w-9 mx-auto rounded-full bg-muted-foreground/30" />
          </div>
          {!bare && (
            <div className="flex items-start justify-between gap-4 px-5 pb-2 lg:pt-5">
              <div className="min-w-0">
                <h2 id={titleId} className="text-lg font-bold text-balance">
                  {title}
                </h2>
                {subtitle && <div className="text-xs text-muted-foreground mt-0.5">{subtitle}</div>}
              </div>
              <button
                type="button"
                onClick={onClose}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Close"
                className="-mt-1.5 -mr-2 shrink-0 flex items-center justify-center size-11 rounded-full text-muted-foreground hover:bg-accent transition cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>
          )}
        </div>
        <div className={clsx("min-h-0 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]", !bare && "px-5 pt-1")}>
          {children}
          {!bare && <div className="h-5" />}
        </div>
      </motion.div>
    </div>
  );
}
