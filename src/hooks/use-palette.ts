"use client";
import { useEffect, useState } from "react";
import { readPalette, type MapPalette } from "@/components/atlas/map-canvas";

/** Map colours come from CSS variables; re-read them whenever the theme changes. */
export function usePalette() {
  const [pal, setPal] = useState<MapPalette | null>(null);
  useEffect(() => {
    const update = () => setPal(readPalette());
    update();
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", update);
    return () => {
      mo.disconnect();
      mq.removeEventListener("change", update);
    };
  }, []);
  return pal;
}
