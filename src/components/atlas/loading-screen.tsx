"use client";
import { useState } from "react";
import { motion } from "motion/react";

// The launch screen looks like the app's icon coming to life: its eight heritage dots gather one by one, the name
// settles under them, and a hairline fills as the map data arrives. When the map is ready the same screen fades off
// it, so opening the atlas is one continuous motion rather than a cut. Plain CSS animation, so it plays from the
// static HTML before any JavaScript has loaded.

const DOTS: [number, number, number, string][] = [
  [25, 24, 9, "#338ced"], [40, 22, 6, "#e76624"], [45, 34, 5, "#9887ef"], [35, 43, 6, "#d28e05"],
  [21, 40, 5.5, "#00a888"], [50, 46, 3.5, "#e24d8b"], [26, 52, 3.5, "#eb6263"], [12, 31, 3, "#0aac23"],
];

function Mark({ still }: { still?: boolean }) {
  return (
    <svg viewBox="6 12 52 46" className="mx-auto size-20" aria-hidden>
      {DOTS.map(([x, y, r, c], i) => (
        <circle
          key={c}
          cx={x}
          cy={y}
          r={r}
          fill={c}
          className={still ? undefined : "animate-in fade-in zoom-in-0 fill-mode-both duration-500 ease-out"}
          style={{ transformOrigin: "center", transformBox: "fill-box", animationDelay: `${80 + i * 55}ms` }}
        />
      ))}
    </svg>
  );
}

function Screen({ bytes, error, done }: { bytes: number; error?: string; done?: boolean }) {
  const pct = done ? 100 : Math.round(6 + 90 * (1 - Math.exp(-bytes / 1_500_000)));
  return (
    <div className="fixed inset-0 grid place-items-center bg-background text-foreground">
      <div className="-mt-10 text-center">
        <Mark still={done} />
        <h1
          className={`font-display mt-5 text-[1.75rem] leading-tight font-semibold tracking-[-0.025em] ${done ? "" : "animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-700"}`}
          style={{ animationDelay: "420ms" }}
        >
          Innovation Atlas
        </h1>
        {error ? (
          <p className="mx-auto mt-3 max-w-xs text-[0.9375rem] text-muted-foreground">
            Couldn’t load the map. Check your connection and try again.
            <span className="mt-1 block text-[0.8125rem] opacity-70">{error}</span>
          </p>
        ) : (
          <div
            role="progressbar"
            aria-label="Loading the atlas"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className={`mx-auto mt-6 h-[3px] w-36 overflow-hidden rounded-full bg-[var(--fill-strong)] ${done ? "" : "animate-in fade-in fill-mode-both duration-500"}`}
            style={{ animationDelay: "600ms" }}
          >
            <div className="h-full rounded-full bg-foreground/60 transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

export function LoadingScreen({ bytes, error }: { bytes: number; error?: string }) {
  return (
    <main>
      <Screen bytes={bytes} error={error} />
    </main>
  );
}

/** Laid over the atlas on its first frame: the launch screen, finished, fading away to the map beneath. */
export function LaunchFade() {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[90]"
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.5, delay: 0.12, ease: [0.4, 0, 0.2, 1] }}
      onAnimationComplete={() => setGone(true)}
    >
      <Screen bytes={0} done />
    </motion.div>
  );
}
