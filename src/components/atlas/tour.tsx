"use client";
import { ArrowLeft, ArrowRight, Check, Route, X } from "lucide-react";
import { motion } from "motion/react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { AtlasData } from "@/lib/data";
import { imageUrl, isPhoto, type Images } from "@/lib/images";
import { TOURS, type Tour, type TourStop } from "@/lib/tours";
import { cn, fmtYearShort, placeLine } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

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
        {!compact && <span className="mt-1.5 line-clamp-2 block text-[13px] leading-snug text-white/80">{tour.blurb}</span>}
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

/** Progress through a tour, one segment per stop, as in Stories; tap one to jump there. */
function Segments({ n, at, onGo, dark }: { n: number; at: number; onGo: (i: number) => void; dark?: boolean }) {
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
          <span
            className={cn(
              "h-[3px] w-full rounded-full transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ring/60",
              i <= at ? "bg-[var(--accent)]" : dark ? "bg-white/25" : "bg-[var(--fill-strong)]",
            )}
          />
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
};

function StopNav({ stops, at, onGo, onEnd, big }: Pick<StopProps, "stops" | "at" | "onGo" | "onEnd"> & { big?: boolean }) {
  const last = at === stops.length - 1;
  return (
    <div className="flex gap-2">
      <Button variant="subtle" onClick={() => onGo(at - 1)} disabled={at === 0} aria-label="Previous stop" className={cn("rounded-full px-3.5", big && "h-12 px-4")}>
        <ArrowLeft className="size-4" />
      </Button>
      <Button onClick={() => (last ? onEnd() : onGo(at + 1))} className={cn("flex-1 gap-1.5 rounded-full bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90", big && "h-12 text-[16px]")}>
        {last ? <>Done <Check className="size-4" /></> : <>Next stop <ArrowRight className="size-4" /></>}
      </Button>
    </div>
  );
}

/** Larger screens: the tour's story, bottom left, while the stop's card opens on the right. */
export function TourCard({ tour, stops, at, data, onGo, onEnd }: StopProps) {
  const stop = stops[at];
  const { title, sub } = stopTitle(stop, data);
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      aria-label={`Tour: ${tour.title}`}
      className="glass-strong absolute bottom-4 left-4 z-20 w-[400px] rounded-[28px] px-5 pt-3.5 pb-4"
    >
      <Segments n={stops.length} at={at} onGo={onGo} />
      <div className="mt-2 flex items-center gap-2">
        <Route className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--accent)]">{tour.title}</span>
        <span className="text-[12px] text-muted-foreground tabular">{at + 1} of {stops.length}</span>
        <Button variant="ghost" size="icon-sm" onClick={onEnd} aria-label="End tour" className="-mr-2">
          <X className="size-4" />
        </Button>
      </div>
      <div key={at} className="animate-in fade-in slide-in-from-bottom-1 duration-300">
        <h2 className="mt-1 font-display text-[22px] leading-[1.12] font-semibold tracking-[-0.02em] [text-wrap:balance]">{title}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground tabular">{sub}</p>
        <p className="mt-2.5 text-[15px] leading-relaxed text-foreground/90" aria-live="polite">{stop.text}</p>
      </div>
      <div className="mt-4">
        <StopNav stops={stops} at={at} onGo={onGo} onEnd={onEnd} />
      </div>
    </motion.section>
  );
}

/** iPhone: the top of the tour sheet; the stop's own card follows underneath. */
export function TourSheetHeader({ tour, stops, at, data, onGo, onEnd }: StopProps) {
  const stop = stops[at];
  const { title, sub } = stopTitle(stop, data);
  return (
    <div className="px-5 pt-0.5">
      <div data-sheet-handle>
        <Segments n={stops.length} at={at} onGo={onGo} />
        <div className="mt-1.5 flex items-center gap-2">
          <Route className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--accent)]">
            {tour.title} <span className="font-normal text-muted-foreground tabular">· {at + 1} of {stops.length}</span>
          </span>
          <Button variant="subtle" size="icon-sm" onClick={onEnd} aria-label="End tour">
            <X className="size-4" />
          </Button>
        </div>
        <h2 className="mt-1 font-display text-[26px] leading-[1.1] font-bold tracking-[-0.025em] [text-wrap:balance]">{title}</h2>
        <p className="mt-0.5 text-[14px] text-muted-foreground tabular">{sub}</p>
      </div>
      <p className="mt-3 text-[17px] leading-relaxed" aria-live="polite">{stop.text}</p>
      <div className="mt-4">
        <StopNav stops={stops} at={at} onGo={onGo} onEnd={onEnd} big />
      </div>
    </div>
  );
}
