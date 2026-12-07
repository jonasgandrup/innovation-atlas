"use client";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { animate, motion, useMotionValue } from "motion/react";
import { cn } from "@/lib/utils";

export type Detent = "peek" | "half" | "full";

const SPRING = { type: "spring", stiffness: 420, damping: 42 } as const;
const TOP_GAP = 56; // the map stays visible above a full-height sheet

/** How much of the screen the sheet covers at each height. */
export function detentHeight(d: Detent, vh: number, peek: number) {
  if (d === "full") return vh - TOP_GAP;
  if (d === "half") return Math.round(vh * 0.52);
  return peek;
}

/**
 * The iPhone sheet, as in Maps: one card at the bottom, at three heights. Drag the grabber, or swipe anywhere
 * on it, to move between heights; at full height its content scrolls, and pulling down from the top shrinks
 * it again. Swiping down past the lowest height dismisses it when `onDismiss` is given.
 */
export function Sheet({
  detent, detents, onDetent, onDismiss, vh, peek, children, label, className,
}: {
  detent: Detent;
  detents: Detent[];
  onDetent: (d: Detent) => void;
  onDismiss?: () => void;
  vh: number;
  peek: number;
  children: ReactNode;
  label: string;
  className?: string;
}) {
  const H = vh - TOP_GAP;
  const yOf = (d: Detent) => H - detentHeight(d, vh, peek);
  const y = useMotionValue(yOf(detent));
  const scroller = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      y.set(H);
    }
    const a = animate(y, yOf(detent), SPRING);
    return () => a.stop();
  }, [detent, vh, peek]); // eslint-disable-line react-hooks/exhaustive-deps

  const settle = (projected: number) => {
    const lowest = Math.max(...detents.map(yOf));
    if (onDismiss && projected > lowest + 70) { onDismiss(); return; }
    const best = detents.reduce((a, b) => (Math.abs(yOf(b) - projected) < Math.abs(yOf(a) - projected) ? b : a));
    if (best === detent) animate(y, yOf(best), SPRING);
    else onDetent(best);
    if (best !== "full") scroller.current?.scrollTo({ top: 0 });
  };

  // one drag gesture, from the grabber or (below full height) from anywhere on the sheet. Moves are followed
  // on the window, so the drag continues when the pointer leaves the sheet (a mouse doesn't capture by itself).
  const suppressClick = useRef(false);
  const onPointerDown = (ev: React.PointerEvent) => {
    if (ev.button !== 0) return;
    const target = ev.target as HTMLElement;
    if (target.closest("[data-no-sheet-drag], input, textarea")) return;
    const fromHandle = !!target.closest("[data-sheet-handle]");
    if (!fromHandle && detent === "full") return; // content scrolls; the touch handler below takes over at the top
    const id = ev.pointerId, x0 = ev.clientX, y0 = ev.clientY, start = y.get();
    let last = y0, t = performance.now(), v = 0, active = false;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dy = e.clientY - y0;
      if (!active) {
        const dx = Math.abs(e.clientX - x0);
        // a sideways swipe (between tour stops) isn't a drag of the sheet
        if (dx >= 6 && dx > Math.abs(dy)) return up(e);
        if (Math.abs(dy) < 6) return;
        active = true;
      }
      const now = performance.now();
      v = (e.clientY - last) / Math.max(1, now - t);
      last = e.clientY;
      t = now;
      const next = start + dy;
      y.set(next < 0 ? next * 0.25 : next); // rubber-band above full height
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!active) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      settle(y.get() + v * 180);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // at full height: pulling down while the content is scrolled to the top moves the sheet instead
  useEffect(() => {
    const el = scroller.current;
    if (!el || detent !== "full") return;
    let startY = 0, startSheet = 0, active = false, lastY = 0, lastT = 0, v = 0;
    const onStart = (e: TouchEvent) => {
      startY = lastY = e.touches[0].clientY;
      lastT = performance.now();
      startSheet = y.get();
      active = false;
    };
    const onMove = (e: TouchEvent) => {
      const cy = e.touches[0].clientY;
      const dy = cy - startY;
      if (!active) {
        if (el.scrollTop > 0 || dy <= 4) return;
        active = true;
        startY = cy;
      }
      e.preventDefault();
      const now = performance.now();
      v = (cy - lastY) / Math.max(1, now - lastT);
      lastY = cy;
      lastT = now;
      y.set(Math.max(0, startSheet + (cy - startY)));
    };
    const onEnd = () => {
      if (active) settle(y.get() + v * 180);
      active = false;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  });

  return (
    <motion.section
      aria-label={label}
      className={cn("sheet absolute inset-x-0 bottom-0 z-30 flex flex-col overflow-hidden rounded-t-[28px] select-none", className)}
      style={{ height: H, y }}
      onPointerDown={onPointerDown}
      onClickCapture={(e) => { if (suppressClick.current) { e.stopPropagation(); e.preventDefault(); } }}
    >
      <div data-sheet-handle className="flex h-5 shrink-0 touch-none items-start justify-center pt-1.5">
        <button
          className="h-1.5 w-10 rounded-full bg-[var(--fill-strong)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label={detent === "full" ? "Shrink" : "Expand"}
          onClick={() => {
            const order: Detent[] = ["peek", "half", "full"];
            const avail = order.filter((d) => detents.includes(d));
            const i = avail.indexOf(detent);
            onDetent(avail[(i + 1) % avail.length]);
          }}
        />
      </div>
      <div
        ref={scroller}
        className={cn("thin-scroll min-h-0 flex-1 overscroll-contain pb-[max(16px,env(safe-area-inset-bottom))]", detent === "full" ? "overflow-y-auto" : "touch-pan-x overflow-hidden")}
      >
        {children}
      </div>
    </motion.section>
  );
}
