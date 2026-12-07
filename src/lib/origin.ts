"use client";
// Where the last tap or click landed, so a card can grow out of what opened it (a dot, a search row, a tour
// tile) and shrink back there when it closes, as cards do in the App Store. Keyboard opens have no origin and
// fall back to a plain slide.

type Tap = { x: number; y: number; w: number; h: number; t: number };
let last: Tap | null = null;
let installed = false;

/** Listens for taps once per page; safe to call from several components. */
export function trackTaps() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener(
    "pointerdown",
    (e) => {
      const el = (e.target as Element | null)?.closest?.("button, a, [cmdk-item], [data-origin]");
      const r = el?.getBoundingClientRect();
      // a control smaller than a card grows from its own box; anything else (the map) from the point itself
      last = r && r.width > 0 && r.width < 640 && r.height < 640
        ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, t: performance.now() }
        : { x: e.clientX, y: e.clientY, w: 16, h: 16, t: performance.now() };
    },
    true,
  );
  // a key press means the next card was opened from the keyboard
  window.addEventListener("keydown", () => (last = null), true);
}

/** The last tap, if it happened within `ms`. */
export function recentTap(ms = 900): Tap | null {
  return last && performance.now() - last.t < ms ? last : null;
}

/**
 * Motion values that put a box of the given size and centre at the last tap, scaled down to the tapped thing's
 * size: use as `initial` and `exit` so the box grows out of it and shrinks back.
 */
export function fromTap(box: { cx: number; cy: number; w: number; h: number }, reduced: boolean) {
  const tap = reduced ? null : recentTap();
  if (!tap) return null;
  const scale = Math.min(0.9, Math.max(0.06, Math.max(tap.w / box.w, tap.h / box.h)));
  return { x: tap.x - box.cx, y: tap.y - box.cy, scale };
}
