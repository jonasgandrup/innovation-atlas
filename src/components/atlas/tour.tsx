"use client";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Pause, Play, Route, X } from "lucide-react";
import { motion } from "motion/react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { AtlasData } from "@/lib/data";
import { imageUrl, isPhoto, type Images } from "@/lib/images";
import { TOURS, type Tour, type TourStop } from "@/lib/tours";
import { cn, fmtYearShort, placeLine } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SharePopover } from "./share-popover";

/** A tour's stops that exist in the data (a renamed record just drops out). */
export function stopsOf(tour: Tour, data: AtlasData): TourStop[] {
  return tour.stops.filter((s) => ("id" in s ? data.byId.has(s.id) : data.places.byId.has(s.place)));
}

/** What a stop is called, and the line under it. */
export function stopTitle(stop: TourStop, data: AtlasData) {
  if ("id" in stop) {
    const inv = data.byId.get(stop.id)!;
    return { title: inv.title, sub: `${inv.yearLabel} · ${placeLine(inv.location)}` };
  }
  const p = data.places.byId.get(stop.place)!;
  return { title: p.name, sub: p.name === p.country ? "Place" : `Place · ${p.country}` };
}

function coverOf(tour: Tour, images: Images | null) {
  const e = images?.[tour.cover];
  return e && isPhoto(e) ? e : undefined;
}

/** Tour years, oldest to newest stop: "1799 – 1971". */
function spanOf(tour: Tour, data: AtlasData) {
  const ys = tour.stops.flatMap((s) => ("id" in s && data.byId.get(s.id) ? [data.byId.get(s.id)!.year] : []));
  return ys.length ? `${fmtYearShort(Math.min(...ys))} – ${fmtYearShort(Math.max(...ys))}` : "";
}

function TourTile({ tour, data, images, onStart, className, compact }: { tour: Tour; data: AtlasData; images: Images | null; onStart: (t: Tour) => void; className?: string; compact?: boolean }) {
  const cover = coverOf(tour, images);
  const n = stopsOf(tour, data).length;
  return (
    <button
      onClick={() => onStart(tour)}
      className={cn(
        "group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-3xl bg-neutral-800 text-left text-white outline-none transition-transform active:scale-[0.98] focus-visible:ring-[3px] focus-visible:ring-ring/60",
        className,
      )}
    >
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnails in a static export
        <img src={imageUrl(cover, 300)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.hidden = true)} className="absolute inset-0 size-full object-cover object-[50%_30%] transition-transform duration-500 group-hover:scale-[1.03]" />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/5" aria-hidden />
      <span className={cn("relative", compact ? "p-3" : "p-4")}>
        <span className={cn("block font-semibold tracking-wide text-white/75 uppercase tabular", compact ? "text-[10px]" : "text-[12px]")}>
          {n} stops{compact ? "" : ` · ${spanOf(tour, data)}`}
        </span>
        <span className={cn("mt-0.5 block font-display leading-[1.1] font-bold tracking-[-0.02em] [text-wrap:balance]", compact ? "text-[16px]" : "mt-1 text-[21px]")}>{tour.title}</span>
        {!compact && <span className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-white/80">{tour.blurb}</span>}
      </span>
    </button>
  );
}

/** Every tour, as the guides in Maps: a picture, a title and one line each. */
export function TourGallery({ open, onOpenChange, data, images, onStart }: { open: boolean; onOpenChange: (o: boolean) => void; data: AtlasData; images: Images | null; onStart: (t: Tour) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-[860px] overflow-y-auto p-0 thin-scroll">
        <div className="px-6 pt-6 pb-2 sm:px-8 sm:pt-8">
          <DialogPrimitive.Title className="font-display text-[30px] leading-tight font-bold tracking-[-0.025em]">Tours</DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1 text-[15px] text-muted-foreground">
            Short stories through the atlas. Each stop flies the map to the place and the people.
          </DialogPrimitive.Description>
        </div>
        <div className="grid grid-cols-2 gap-3 px-6 pt-3 pb-6 sm:grid-cols-3 sm:gap-4 sm:px-8 sm:pb-8">
          {TOURS.map((t) => (
            <TourTile key={t.id} tour={t} data={data} images={images} onStart={onStart} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** iPhone home sheet: tours side by side, scrolled sideways, as "Guides" in Maps. */
export function ToursCarousel({ data, images, onStart, onAll }: { data: AtlasData; images: Images | null; onStart: (t: Tour) => void; onAll: () => void }) {
  return (
    <section aria-label="Tours">
      <div className="flex items-baseline justify-between">
        <h3 className="text-[17px] font-semibold">Tours</h3>
        <button onClick={onAll} className="text-[15px] text-[var(--accent)]">See all</button>
      </div>
      <div className="-mx-4 mt-2 flex snap-x gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1 scrollbar-none" data-no-sheet-drag>
        {TOURS.map((t) => (
          <TourTile key={t.id} tour={t} data={data} images={images} onStart={onStart} compact className="w-[140px] shrink-0 snap-start" />
        ))}
      </div>
    </section>
  );
}

/** How long a stop stays up when the tour plays by itself: long enough to read it, and watch the map arrive. */
function stopSeconds(stop: TourStop) {
  const words = stop.text.split(/\s+/).length;
  return Math.min(18, Math.max(9, 5 + words * 0.28));
}

/**
 * Progress through a tour, one segment per stop, as in Stories; tap one to jump there. While the tour plays by
 * itself, the current segment fills up, and moves on when it's full.
 */
function Segments({ n, at, onGo, auto, running, seconds, onDone }: { n: number; at: number; onGo: (i: number) => void; auto: boolean; running: boolean; seconds: number; onDone: () => void }) {
  return (
    <div className="flex gap-1" role="tablist" aria-label="Stops">
      {Array.from({ length: n }, (_, i) => (
        <button
          key={i}
          role="tab"
          aria-selected={i === at}
          aria-label={`Stop ${i + 1}`}
          onClick={() => onGo(i)}
          className="group flex h-4 flex-1 items-center outline-none"
        >
          <span className="relative h-[3px] w-full overflow-hidden rounded-full bg-[var(--fill-strong)] group-focus-visible:ring-2 group-focus-visible:ring-ring/60">
            {(i < at || (i === at && !auto)) && <span className="absolute inset-0 bg-[var(--accent)]" />}
            {i === at && auto && (
              <span
                className="tour-fill absolute inset-0 bg-[var(--accent)]"
                style={{ "--tour-dur": `${seconds}s`, animationPlayState: running ? "running" : "paused" } as React.CSSProperties}
                onAnimationEnd={onDone}
              />
            )}
          </span>
        </button>
      ))}
    </div>
  );
}

type StopProps = {
  tour: Tour;
  stops: TourStop[];
  at: number;
  data: AtlasData;
  onGo: (i: number) => void;
  onEnd: () => void;
  /** Playing by itself (the user pressed Play) … */
  auto: boolean;
  /** … and not held up by another card opened on top of the stop's own. */
  running: boolean;
  onAuto: () => void;
  shareUrl: () => string;
};

function StopNav({ stops, at, onGo, onEnd, auto, onAuto, big }: Pick<StopProps, "stops" | "at" | "onGo" | "onEnd" | "auto" | "onAuto"> & { big?: boolean }) {
  const last = at === stops.length - 1;
  const round = cn("rounded-full px-3.5", big && "h-12 px-4");
  return (
    <div className="flex gap-2">
      <Button variant="subtle" onClick={() => onGo(at - 1)} disabled={at === 0} aria-label="Previous stop" className={round}>
        <ArrowLeft className="size-4" />
      </Button>
      <Button variant="subtle" onClick={onAuto} aria-label={auto ? "Pause tour" : "Play tour"} aria-pressed={auto} className={round}>
        {auto ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
      </Button>
      <Button onClick={() => (last ? onEnd() : onGo(at + 1))} className={cn("flex-1 gap-1.5 rounded-full bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90", big && "h-12 text-[16px]")}>
        {last ? <>Done <Check className="size-4" /></> : <>Next stop <ArrowRight className="size-4" /></>}
      </Button>
    </div>
  );
}

/** Which way the stops are moving, so the new one slides in from that side. */
function useDirection(at: number) {
  const [prev, setPrev] = useState(at);
  const [dir, setDir] = useState(1);
  if (prev !== at) {
    setPrev(at);
    setDir(at > prev ? 1 : -1);
  }
  return dir;
}

function TourTop({ tour, stops, at, onEnd, shareUrl, subtle }: Pick<StopProps, "tour" | "stops" | "at" | "onEnd" | "shareUrl"> & { subtle?: boolean }) {
  return (
    <div className="mt-2 flex items-center gap-1.5">
      <Route className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--accent)]">
        {tour.title} <span className="font-normal text-muted-foreground tabular">· {at + 1} of {stops.length}</span>
      </span>
      <SharePopover getUrl={shareUrl} title={tour.title} label={`Share ${tour.title}`} note="Opens the atlas at the start of this tour." variant={subtle ? "subtle" : "ghost"} size="icon-sm" />
      <Button variant={subtle ? "subtle" : "ghost"} size="icon-sm" onClick={onEnd} aria-label="End tour" className={subtle ? undefined : "-mr-2"}>
        <X className="size-4" />
      </Button>
    </div>
  );
}

/** Larger screens: the tour's story, bottom left, while the stop's card opens on the right. */
export function TourCard(props: StopProps) {
  const { tour, stops, at, data, onGo, onEnd, auto, running, onAuto } = props;
  const stop = stops[at];
  const { title, sub } = stopTitle(stop, data);
  const dir = useDirection(at);
  const next = () => (at < stops.length - 1 ? onGo(at + 1) : onAuto());
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      aria-label={`Tour: ${tour.title}`}
      className="glass-strong absolute bottom-4 left-4 z-20 w-[400px] rounded-[28px] px-5 pt-3.5 pb-4"
    >
      <Segments n={stops.length} at={at} onGo={onGo} auto={auto} running={running} seconds={stopSeconds(stop)} onDone={next} />
      <TourTop {...props} />
      <div key={at} className={cn("animate-in fade-in duration-300", dir > 0 ? "slide-in-from-right-3" : "slide-in-from-left-3")}>
        <h2 className="mt-1 font-display text-[22px] leading-[1.12] font-semibold tracking-[-0.02em] [text-wrap:balance]">{title}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground tabular">{sub}</p>
        <p className="mt-2.5 text-[15px] leading-relaxed text-foreground/90" aria-live="polite">{stop.text}</p>
      </div>
      <div className="mt-4">
        <StopNav stops={stops} at={at} onGo={onGo} onEnd={onEnd} auto={auto} onAuto={onAuto} />
      </div>
    </motion.section>
  );
}

/** iPhone: the top of the tour sheet; the stop's own card follows underneath. Swipe sideways to change stops. */
export function TourSheetHeader(props: StopProps) {
  const { stops, at, data, onGo, onEnd, auto, running, onAuto } = props;
  const stop = stops[at];
  const { title, sub } = stopTitle(stop, data);
  const dir = useDirection(at);
  const next = () => (at < stops.length - 1 ? onGo(at + 1) : onAuto());
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  return (
    <div
      className="touch-pan-y px-5 pt-0.5"
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest("button")) swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const s0 = swipe.current;
        swipe.current = null;
        if (!s0 || s0.id !== e.pointerId) return;
        const dx = e.clientX - s0.x, dy = e.clientY - s0.y;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (dx < 0 && at < stops.length - 1) onGo(at + 1);
        else if (dx > 0 && at > 0) onGo(at - 1);
      }}
      onPointerCancel={() => (swipe.current = null)}
    >
      <div data-sheet-handle>
        <Segments n={stops.length} at={at} onGo={onGo} auto={auto} running={running} seconds={stopSeconds(stop)} onDone={next} />
        <TourTop {...props} subtle />
      </div>
      <div key={at} className={cn("animate-in fade-in duration-300", dir > 0 ? "slide-in-from-right-6" : "slide-in-from-left-6")}>
        <h2 className="mt-1 font-display text-[26px] leading-[1.1] font-bold tracking-[-0.025em] [text-wrap:balance]">{title}</h2>
        <p className="mt-0.5 text-[14px] text-muted-foreground tabular">{sub}</p>
        <p className="mt-3 text-[17px] leading-relaxed" aria-live="polite">{stop.text}</p>
      </div>
      <div className="mt-4">
        <StopNav stops={stops} at={at} onGo={onGo} onEnd={onEnd} auto={auto} onAuto={onAuto} big />
      </div>
    </div>
  );
}
