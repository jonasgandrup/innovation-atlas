"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MousePointerClick, X } from "lucide-react";

const KEY = "innovation-atlas:hint-dismissed";

/** A one-time tip; remembered per browser when storage is available. */
export function Hint({ hidden, isMobile, bottom }: { hidden: boolean; isMobile: boolean; bottom: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let dismissed = false;
    try { dismissed = localStorage.getItem(KEY) === "1"; } catch {}
    if (!dismissed) {
      const t = setTimeout(() => setShow(true), 3400);
      return () => clearTimeout(t);
    }
  }, []);
  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem(KEY, "1"); } catch {}
  };
  // once the visitor has opened something, the tip has done its job
  const [prevHidden, setPrevHidden] = useState(hidden);
  if (hidden !== prevHidden) {
    setPrevHidden(hidden);
    if (hidden && show) setShow(false);
  }
  useEffect(() => {
    if (hidden) try { localStorage.setItem(KEY, "1"); } catch {}
  }, [hidden]);
  return (
    <AnimatePresence>
      {show && !hidden && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="glass-strong absolute inset-x-0 z-20 mx-auto flex w-fit max-w-[min(560px,calc(100%-24px))] items-center gap-3 rounded-[22px] py-2 pr-2 pl-4 text-[0.8125rem] leading-snug shadow-lg [text-wrap:pretty]"
          style={{ bottom }}
          role="status"
        >
          <MousePointerClick className="size-4 shrink-0 text-muted-foreground" />
          <span>
            {isMobile ? "Tap a circle to zoom in, a dot to meet the people." : "Click any dot to meet the people behind it, then switch views to watch them move."}
          </span>
          <button onClick={dismiss} className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-[var(--fill)]" aria-label="Dismiss tip">
            <X className="size-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
