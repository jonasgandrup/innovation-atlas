"use client";
import { useId, useState } from "react";
import { motion } from "motion/react";
import { globeSvg, lightSvg, mark, markDefs } from "@/lib/mark";
import { LAUNCH_ICON } from "@/lib/splash";

// The launch screen is the app's icon coming to life: Earth at night, and its lights (the atlas's people, by heritage)
// come on one by one from west to east; the name settles under it and a hairline fills as the map data arrives. On
// iPhone the system's launch image shows the same icon, unlit, in the same place, so the lights pick up from there.
// When the map is ready the same screen fades off it, so opening the atlas is one continuous motion rather than a cut.
// Plain CSS animation, so it plays from the static HTML before any JavaScript has loaded.

const LIGHTS = [...mark.lights].sort((a, b) => a.x - b.x);

function Mark({ still }: { still?: boolean }) {
  const id = "l" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <div
      className={`mx-auto overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.18)] dark:shadow-[0_0_0_0.5px_rgba(255,255,255,0.16),0_4px_14px_rgba(0,0,0,0.5)] ${still ? "" : "animate-in fade-in zoom-in-95 fill-mode-both duration-500 ease-out [@media(display-mode:standalone)]:animate-none"}`}
      style={{ width: LAUNCH_ICON.size, height: LAUNCH_ICON.size, borderRadius: (LAUNCH_ICON.size * 14) / 64 }}
    >
      <svg viewBox="0 0 64 64" className="block size-full" aria-hidden>
        <g dangerouslySetInnerHTML={{ __html: `<defs>${markDefs(id)}</defs><rect width="64" height="64" fill="url(#${id}-tile)"/>${globeSvg(id)}` }} />
        {LIGHTS.map((l, i) => (
          <g
            key={l.group}
            className={still ? undefined : "animate-in fade-in zoom-in-0 fill-mode-both duration-500 ease-out"}
            style={{ transformOrigin: "center", transformBox: "fill-box", animationDelay: `${220 + i * 90}ms` }}
            dangerouslySetInnerHTML={{ __html: lightSvg(l, id) }}
          />
        ))}
      </svg>
    </div>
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
