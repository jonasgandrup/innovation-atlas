"use client";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { ChartNoAxesColumn, Info, Navigation, Search, Shuffle, Waypoints } from "lucide-react";
import type { Mode } from "@/lib/types";
import { MODES } from "@/lib/taxonomy";
import { cn, fmtInt } from "@/lib/utils";
import { Segmented } from "./segmented";
import { EraChips, Timeline } from "./timeline";
import { SheetFilters, type LegendProps } from "./legend-panel";
import { ListBody } from "./list-panel";
import { SharePopover } from "./share-popover";
import type { Detent } from "./sheet";

/**
 * The iPhone home sheet. At its lowest height: search, the view switch and the timeline. Pulled to half
 * height it adds tours, this year's anniversaries and the filters; at full height, the list of every innovation in view.
 */
export function MobileHome({
  detent, total, onSearch, onSurprise, mode, onMode, timeline, filters, list, onPeek, shareUrl, tours, thisYear,
}: {
  detent: Detent;
  total: number;
  onSearch: () => void;
  onSurprise: () => void;
  mode: Mode;
  onMode: (m: Mode) => void;
  timeline: ComponentProps<typeof Timeline>;
  filters: LegendProps;
  list: ComponentProps<typeof ListBody>;
  /** Height of the always-visible part, so the sheet's lowest height fits it exactly. */
  onPeek: (h: number) => void;
  shareUrl: () => string;
  /** The tours carousel, first thing under the timeline once the sheet is pulled up. */
  tours: ReactNode;
  /** "This year in history", under the tours. */
  thisYear: ReactNode;
}) {
  const peekRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = peekRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => onPeek(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [onPeek]);

  return (
    <>
      <div ref={peekRef} className="px-4 pb-3">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onSearch}
            className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-[var(--fill)] px-3 text-left text-[1.0625rem] text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Search className="size-[18px] shrink-0" />
            <span className="truncate">Search {fmtInt(total)} innovations</span>
          </button>
          <button
            onClick={onSurprise}
            aria-label="Surprise me: open a random innovation"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--fill)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Shuffle className="size-[18px]" />
          </button>
        </div>
        <div className="mt-3">
          <Segmented value={mode} onChange={onMode} options={MODES.map((m) => ({ id: m.id, label: m.id === "location" ? "Where made" : m.label, title: m.long }))} size="sm" />
        </div>
        <div className="mt-3.5">
          <Timeline {...timeline} inSheet />
        </div>
      </div>
      <div className={cn("px-4 pt-2 transition-opacity duration-300", detent === "peek" && "opacity-0")} aria-hidden={detent === "peek"}>
        <div className="mb-5">{tours}</div>
        <div className="mb-5">{thisYear}</div>
        <EraChips range={timeline.range} onRange={timeline.onRange} inSheet />
        <div className="mt-4">
          <SheetFilters {...filters} />
        </div>
        <p className="mt-3 text-[0.75rem] text-muted-foreground tabular">
          {fmtInt(filters.stats.innovations)} innovations · {fmtInt(filters.stats.people)} people in view
        </p>
        <div className="mt-2 flex items-center gap-4 text-[0.875rem] font-medium text-[var(--accent)]">
          <SharePopover getUrl={shareUrl} label="Share this view" side="top" align="start" trigger={<button>Share this view</button>} />
        </div>
      </div>
      <div className="mt-4 border-t border-[var(--hairline)]">
        <ListBody {...list} embedded />
      </div>
    </>
  );
}

/** The small map buttons in one capsule, top right, as in Maps, with the location arrow at the bottom. */
export function MapCapsule({ onInsights, onAbout, journeys, onJourneys, onNear, nearOn, onBottom }: { onInsights: () => void; onAbout: () => void; journeys: boolean; onJourneys: () => void; onNear: () => void; nearOn: boolean; onBottom?: (px: number) => void }) {
  // the map keeps its dots and callouts below the capsule, so it reports where the capsule ends
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !onBottom) return;
    const report = () => onBottom(Math.round(el.getBoundingClientRect().bottom));
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onBottom]);
  const btn = "grid size-11 place-items-center text-foreground/80 outline-none focus-visible:bg-[var(--glass-hover)] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset";
  return (
    <div ref={ref} className="glass absolute top-[max(12px,env(safe-area-inset-top))] right-3 z-20 flex flex-col overflow-hidden rounded-[14px]">
      <button className={btn} onClick={onInsights} aria-label="Insights: charts of the data"><ChartNoAxesColumn className="size-[18px]" /></button>
      <span className="mx-2 h-px bg-[var(--hairline)]" />
      <button className={cn(btn, journeys && "text-[var(--accent)]")} onClick={onJourneys} aria-pressed={journeys} aria-label="Show journeys from heritage to where the work happened"><Waypoints className="size-[18px]" /></button>
      <span className="mx-2 h-px bg-[var(--hairline)]" />
      <button className={btn} onClick={onAbout} aria-label="About this map"><Info className="size-[18px]" /></button>
      <span className="mx-2 h-px bg-[var(--hairline)]" />
      <button className={cn(btn, nearOn && "text-[var(--accent)]")} onClick={onNear} aria-label="What happened near you"><Navigation className={cn("size-[17px]", nearOn && "fill-current")} /></button>
    </div>
  );
}
