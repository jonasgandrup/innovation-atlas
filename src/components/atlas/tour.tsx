"use client";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bookmark, BookmarkPlus, Check, Pause, Pencil, Play, Route, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { fromTap } from "@/lib/origin";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { AtlasData } from "@/lib/data";
import { imageUrl, isPhoto, type ImageEntry, type Images } from "@/lib/images";
import { TOURS, stopRef, type Tour, type TourStop } from "@/lib/tours";
import { SAVED_ID } from "@/lib/library";
import { cn, fmtInt, fmtYearShort, lifespan, placeLine } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SharePopover } from "./share-popover";
import { TourMenu } from "./item-menu";

/** A tour's stops that exist in the data (a renamed record just drops out). */
export function stopsOf(tour: Tour, data: AtlasData): TourStop[] {
  return tour.stops.filter((s) => {
    const r = stopRef(s);
    return r.kind === "inv" ? data.byId.has(r.id) : r.kind === "place" ? data.places.byId.has(r.id) : data.byPerson.has(r.id);
  });
}

/** What a stop is called, and the line under it. */
export function stopTitle(stop: TourStop, data: AtlasData) {
  if ("id" in stop) {
    const inv = data.byId.get(stop.id)!;
    return { title: inv.title, sub: `${inv.yearLabel} · ${placeLine(inv.location)}` };
  }
  if ("person" in stop) {
    const works = data.byPerson.get(stop.person)!;
    const p = works[0].people.find((x) => x.name === stop.person)!;
    return { title: p.name, sub: ["Person", lifespan(p), p.ethnicity].filter(Boolean).join(" · ") };
  }
  const p = data.places.byId.get(stop.place)!;
  return { title: p.name, sub: p.name === p.country ? "Place" : `Place · ${p.country}` };
}

/** A stop's words: the tour's, or (a stop of yours without a note) a line about it. */
function stopText(stop: TourStop, data: AtlasData): { text: string; own: boolean } {
  if (stop.text) return { text: stop.text, own: true };
  if ("id" in stop) return { text: data.byId.get(stop.id)!.summary, own: false };
  if ("person" in stop) {
    const n = data.byPerson.get(stop.person)!.length;
    return { text: `${fmtInt(n)} ${n === 1 ? "innovation" : "innovations"} in the atlas.`, own: false };
  }
  const p = data.places.byId.get(stop.place)!;
  return { text: [p.works.length ? `${fmtInt(p.works.length)} innovations happened here.` : "", p.born.length ? `${fmtInt(p.born.length)} people were born here.` : ""].filter(Boolean).join(" "), own: false };
}

/** The tour's cover photo; a tour of yours takes the pictures among its stops (up to four, for a mosaic). */
function coversOf(tour: Tour, images: Images | null, data: AtlasData, placeWiki?: Record<string, string> | null) {
  const photo = (title?: string) => {
    const e = title ? images?.[title] : undefined;
    return e && isPhoto(e) ? e : undefined;
  };
  if (tour.cover) {
    const e = photo(tour.cover);
    return e ? [e] : [];
  }
  const out: NonNullable<ReturnType<typeof photo>>[] = [];
  for (const s of stopsOf(tour, data)) {
    const r = stopRef(s);
    const title = r.kind === "inv" ? data.byId.get(r.id)?.wiki : r.kind === "person" ? data.byPerson.get(r.id)?.[0].people.find((p) => p.name === r.id)?.wiki : placeWiki?.[r.id];
    const e = photo(title);
    if (e && !out.some((o) => o[0] === e[0])) out.push(e);
    if (out.length === 4) break;
  }
  return out;
}

/** One picture, or for a tour of yours a mosaic of its stops, as a playlist's artwork in Music. */
function Cover({ covers, width }: { covers: ImageEntry[]; width: number }) {
  const hide = (e: React.SyntheticEvent<HTMLImageElement>) => (e.currentTarget.hidden = true);
  if (covers.length < 4)
    return covers[0] ? (
      // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnails in a static export
      <img src={imageUrl(covers[0], width)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide} className="absolute inset-0 size-full object-cover object-[50%_30%] transition-transform duration-500 group-hover:scale-[1.03]" />
    ) : null;
  return (
    <span className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-px bg-neutral-700" aria-hidden>
      {covers.slice(0, 4).map((c) => (
        // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnails in a static export
        <img key={c[0]} src={imageUrl(c, Math.round(width / 2) + 40)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide} className="size-full object-cover object-[50%_30%]" />
      ))}
    </span>
  );
}

/** Tour years, oldest to newest stop: "1799 – 1971". */
function spanOf(tour: Tour, data: AtlasData) {
  const ys = tour.stops.flatMap((s) => ("id" in s && data.byId.get(s.id) ? [data.byId.get(s.id)!.year] : []));
  if (!ys.length) return "";
  const [a, b] = [fmtYearShort(Math.min(...ys)), fmtYearShort(Math.max(...ys))];
  return a === b ? a : `${a} – ${b}`;
}

type TileProps = { tour: Tour; data: AtlasData; images: Images | null; placeWiki?: Record<string, string> | null; onStart: (t: Tour) => void; onEdit?: (id: string) => void; className?: string; compact?: boolean };

function TourTile({ tour, data, images, placeWiki, onStart, onEdit, className, compact }: TileProps) {
  const covers = coversOf(tour, images, data, placeWiki);
  const cover = covers[0];
  const n = stopsOf(tour, data).length;
  const span = spanOf(tour, data);
  return (
    <div className={cn("group relative", className)}>
      <TourMenu tour={tour} onStart={onStart}>
      <button
        onClick={() => onStart(tour)}
        className="relative flex aspect-[4/5] w-full flex-col justify-end overflow-hidden rounded-3xl bg-neutral-800 text-left text-white outline-none transition-transform active:scale-[0.98] focus-visible:ring-[3px] focus-visible:ring-ring/60"
      >
        <Cover covers={covers} width={300} />
        {!cover && tour.id === SAVED_ID && <Bookmark className="absolute top-1/3 left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 fill-current text-white/25" aria-hidden />}
        <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/5" aria-hidden />
        <span className={cn("relative", compact ? "p-3" : "p-4")}>
          <span className={cn("block font-semibold tracking-wide text-white/75 uppercase tabular", compact ? "text-[0.625rem]" : "text-[0.75rem]")}>
            {n} {n === 1 ? "stop" : "stops"}{compact || !span ? "" : ` · ${span}`}
          </span>
          <span className={cn("mt-0.5 block font-display leading-[1.1] font-bold tracking-[-0.02em] [text-wrap:balance]", compact ? "text-[1rem]" : "mt-1 text-[1.3125rem]")}>{tour.title}</span>
          {!compact && tour.blurb && <span className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-snug text-white/80">{tour.blurb}</span>}
        </span>
      </button>
      </TourMenu>
      {onEdit && (
        <button
          onClick={() => onEdit(tour.id)}
          aria-label={`Edit ${tour.title}`}
          className={cn("absolute grid place-items-center rounded-full bg-black/45 text-white backdrop-blur-md outline-none hover:bg-black/60 focus-visible:ring-[3px] focus-visible:ring-ring/60", compact ? "top-2 right-2 size-7" : "top-3 right-3 size-8")}
        >
          <Pencil className={compact ? "size-3.5" : "size-4"} />
        </button>
      )}
    </div>
  );
}

/** Every tour, as the guides in Maps: yours first, then ours, each a picture, a title and one line. */
export function TourGallery({
  open, onOpenChange, data, images, placeWiki, mine, onStart, onEdit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  data: AtlasData;
  images: Images | null;
  placeWiki: Record<string, string> | null;
  /** Your tours that have stops ("Saved" among them). */
  mine: Tour[];
  onStart: (t: Tour) => void;
  onEdit: (id: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-[860px] overflow-y-auto p-0 thin-scroll" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
        <div className="px-6 pt-6 pb-2 sm:px-8 sm:pt-8">
          <DialogPrimitive.Title className="font-display text-[1.875rem] leading-tight font-bold tracking-[-0.025em]">Tours</DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1 text-[0.9375rem] text-muted-foreground">
            Short stories through the atlas. Each stop flies the map to the place and the people.
          </DialogPrimitive.Description>
        </div>
        <h3 className="px-6 pt-4 text-[1.3125rem] font-bold tracking-[-0.02em] sm:px-8">Your tours</h3>
        {mine.length ? (
          <div className="grid grid-cols-2 gap-3 px-6 pt-2 sm:grid-cols-3 sm:gap-4 sm:px-8">
            {mine.map((t) => (
              <TourTile key={t.id} tour={t} data={data} images={images} placeWiki={placeWiki} onStart={onStart} onEdit={onEdit} />
            ))}
          </div>
        ) : (
          <p className="mx-6 mt-2 flex items-center gap-3 rounded-2xl bg-[var(--fill)] px-4 py-3.5 text-[0.875rem] leading-snug text-muted-foreground sm:mx-8">
            <Bookmark className="size-5 shrink-0 text-[var(--accent)]" aria-hidden />
            <span>
              Make your own: tap <span className="font-medium text-foreground">Save</span> on any innovation, person or place to keep it, or start a tour of
              your own, with your notes at each stop. Share it as a link.
            </span>
          </p>
        )}
        <h3 className="px-6 pt-8 text-[1.3125rem] font-bold tracking-[-0.02em] sm:px-8">Featured</h3>
        <div className="grid grid-cols-2 gap-3 px-6 pt-2 pb-6 sm:grid-cols-3 sm:gap-4 sm:px-8 sm:pb-8">
          {TOURS.map((t) => (
            <TourTile key={t.id} tour={t} data={data} images={images} onStart={onStart} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** iPhone home sheet: tours side by side, scrolled sideways, as "Guides" in Maps; yours first. */
export function ToursCarousel({ data, images, placeWiki, mine, onStart, onAll }: { data: AtlasData; images: Images | null; placeWiki: Record<string, string> | null; mine: Tour[]; onStart: (t: Tour) => void; onAll: () => void }) {
  return (
    <section aria-label="Tours">
      <div className="flex items-baseline justify-between">
        <h3 className="text-[1.0625rem] font-semibold">Tours</h3>
        <button onClick={onAll} className="text-[0.9375rem] text-[var(--accent)]">See all</button>
      </div>
      <div className="-mx-4 mt-2 flex snap-x gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1 scrollbar-none" data-no-sheet-drag>
        {[...mine, ...TOURS].map((t) => (
          <TourTile key={t.id} tour={t} data={data} images={images} placeWiki={placeWiki} onStart={onStart} compact className="w-[140px] shrink-0 snap-start" />
        ))}
      </div>
    </section>
  );
}

/** How long a stop stays up when the tour plays by itself: long enough to read it, and watch the map arrive. */
function stopSeconds(text: string) {
  const words = text.split(/\s+/).length;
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
  /** A tour of yours: open it to edit. */
  onEdit?: () => void;
  /** A tour from someone's link: keep a copy. */
  onSave?: () => void;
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
      <Button onClick={() => (last ? onEnd() : onGo(at + 1))} className={cn("flex-1 gap-1.5 rounded-full bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90", big && "h-12 text-[1rem]")}>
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

function TourTop({ tour, stops, at, onEnd, shareUrl, onEdit, onSave, subtle }: Pick<StopProps, "tour" | "stops" | "at" | "onEnd" | "shareUrl" | "onEdit" | "onSave"> & { subtle?: boolean }) {
  const v = subtle ? "subtle" : "ghost";
  return (
    <div className="mt-2 flex items-center gap-1.5">
      {tour.id === SAVED_ID ? <Bookmark className="size-3.5 shrink-0 fill-current text-[var(--accent)]" aria-hidden /> : <Route className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden />}
      <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold text-[var(--accent)]">
        {tour.title} <span className="font-normal text-muted-foreground tabular">· {at + 1} of {stops.length}</span>
      </span>
      {onSave && (
        <Button variant="subtle" size="sm" onClick={onSave} className="h-8 gap-1 rounded-full px-3 text-[0.8125rem]">
          <BookmarkPlus className="size-3.5" /> Save tour
        </Button>
      )}
      {onEdit && (
        <Button variant={v} size="icon-sm" onClick={onEdit} aria-label={`Edit ${tour.title}`}>
          <Pencil className="size-4" />
        </Button>
      )}
      <SharePopover getUrl={shareUrl} title={tour.title} label={`Share ${tour.title}`} note={tour.mine || tour.shared ? "The whole tour, with your notes, is in the link." : "Opens the atlas at the start of this tour."} variant={v} size="icon-sm" />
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
  const words = stopText(stop, data);
  const dir = useDirection(at);
  const next = () => (at < stops.length - 1 ? onGo(at + 1) : onAuto());
  // grows out of the tour's tile, as the side panel grows out of a dot
  const reduced = useReducedMotion() ?? false;
  const [from] = useState(() => fromTap({ cx: 16 + 200, cy: window.innerHeight - 16 - 130, w: 400, h: 260 }, reduced));
  const hidden = from ? { ...from, opacity: 0 } : { opacity: 0, y: 12 };
  return (
    <motion.section
      initial={hidden}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ type: "spring", stiffness: 330, damping: 32, opacity: { duration: from ? 0.16 : 0.25 } }}
      aria-label={`Tour: ${tour.title}`}
      className="glass-strong absolute bottom-4 left-4 z-20 w-[400px] rounded-[28px] px-5 pt-3.5 pb-4"
    >
      <Segments n={stops.length} at={at} onGo={onGo} auto={auto} running={running} seconds={stopSeconds(words.text)} onDone={next} />
      <TourTop {...props} />
      <div key={at} className={cn("animate-in fade-in duration-300", dir > 0 ? "slide-in-from-right-3" : "slide-in-from-left-3")}>
        <h2 className="mt-1 font-display text-[1.375rem] leading-[1.12] font-semibold tracking-[-0.02em] [text-wrap:balance]">{title}</h2>
        <p className="mt-0.5 text-[0.8125rem] text-muted-foreground tabular">{sub}</p>
        <p className={cn("mt-2.5 text-[0.9375rem] leading-relaxed", words.own ? "text-foreground/90" : "line-clamp-4 text-muted-foreground")} aria-live="polite">{words.text}</p>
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
  const words = stopText(stop, data);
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
        <Segments n={stops.length} at={at} onGo={onGo} auto={auto} running={running} seconds={stopSeconds(words.text)} onDone={next} />
        <TourTop {...props} subtle />
      </div>
      <div key={at} className={cn("animate-in fade-in duration-300", dir > 0 ? "slide-in-from-right-6" : "slide-in-from-left-6")}>
        <h2 className="mt-1 font-display text-[1.625rem] leading-[1.1] font-bold tracking-[-0.025em] [text-wrap:balance]">{title}</h2>
        <p className="mt-0.5 text-[0.875rem] text-muted-foreground tabular">{sub}</p>
        <p className={cn("mt-3 text-[1.0625rem] leading-relaxed", !words.own && "line-clamp-4 text-muted-foreground")} aria-live="polite">{words.text}</p>
      </div>
      <div className="mt-4">
        <StopNav stops={stops} at={at} onGo={onGo} onEnd={onEnd} auto={auto} onAuto={onAuto} big />
      </div>
    </div>
  );
}
