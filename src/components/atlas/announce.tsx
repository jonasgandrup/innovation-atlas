"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";

// Two ways to tell someone what just happened. `say` speaks to screen readers only (a card opened, a tour moved
// on); `toast` also shows a small capsule at the top, as iOS does for "Link copied".

type Announce = { say: (text: string) => void; toast: (text: string) => void };
const Ctx = createContext<Announce>({ say: () => {}, toast: () => {} });
export const useAnnounce = () => useContext(Ctx);

export function Announcer({ children }: { children: ReactNode }) {
  const [spoken, setSpoken] = useState("");
  const [shown, setShown] = useState<{ text: string; n: number } | null>(null);
  const timer = useRef(0);
  const say = useCallback((text: string) => {
    // the same words twice in a row must still be read: clear, then set
    setSpoken("");
    requestAnimationFrame(() => setSpoken(text));
  }, []);
  const toast = useCallback((text: string) => {
    setShown((s) => ({ text, n: (s?.n ?? 0) + 1 }));
    say(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(null), 1800);
  }, [say]);
  return (
    <Ctx.Provider value={{ say, toast }}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{spoken}</div>
      <AnimatePresence>
        {shown && (
          <motion.div
            key={shown.n}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="glass-strong pointer-events-none fixed top-[max(16px,env(safe-area-inset-top))] left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full py-2 pr-4 pl-3 text-[0.875rem] font-semibold"
            aria-hidden
          >
            <Check className="size-4 text-[#30a14e] dark:text-[#32d74b]" strokeWidth={2.5} />
            {shown.text}
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}
