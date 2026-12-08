"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Dot } from "@/lib/types";
import { ERAS, GROUPS } from "@/lib/taxonomy";
import { AXIS_TICKS, MAX_YEAR, MIN_YEAR, tToYear, yearToT } from "@/lib/timescale";
import { cn, fmtInt, fmtYear, fmtYearShort as yearShort } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import type { Stats } from "./atlas";

const BINS = 110;

/** Quick picks for a stretch of history. */
export function EraChips({ range, onRange, inSheet = false }: { range: [number, number]; onRange: (r: [number, number]) => void; inSheet?: boolean }) {
  const activeEra = ERAS.find((e) => e.from === range[0] && e.to === range[1])?.id ?? (range[0] === MIN_YEAR && range[1] === MAX_YEAR ? "all" : null);
  return (
    // when the row is narrower than its chips it scrolls, and its far edge fades instead of cutting a chip in half
    <div className={cn("-my-1 flex min-w-0 flex-1 gap-1 overflow-x-auto py-1 scrollbar-none", inSheet ? "-mx-4 gap-1.5 px-4" : "pr-6 [mask-image:linear-gradient(to_right,#000_calc(100%-24px),transparent)]")}>
      {ERAS.map((e) => (
        <button
          key={e.id}
          onClick={() => onRange([e.from, e.to])}
          aria-pressed={activeEra === e.id}
          className={cn(
            "h-8 shrink-0 rounded-full px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            activeEra === e.id ? "bg-[var(--accent)] text-white" : "text-muted-foreground hover:bg-[var(--fill)] hover:text-foreground",
            inSheet && activeEra !== e.id && "bg-[var(--fill)]",
          )}
        >
          {e.label}
        </button>
      ))}
    </div>
  );
}


export function Timeline({
  dots, match, range, onRange, playing, onPlay, stats, rightInset, leftInset = 0, isMobile, inSheet = false,
}: {
  dots: Dot[];
  /** Every filter except time. */
  match: (d: Dot) => boolean;
  range: [number, number];
  onRange: (r: [number, number]) => void;
  playing: boolean;
  onPlay: () => void;
  stats: Stats;
  rightInset: number;
  leftInset?: number;
  isMobile: boolean;
  /** Drawn inside the iPhone sheet rather than floating over the map. */
  inSheet?: boolean;
}) {
  // stacked counts per bin and heritage group (time filter not applied: this is the overview)
  const { bins, max } = useMemo(() => {
    const bins = Array.from({ length: BINS }, () => new Array<number>(GROUPS.length).fill(0));
    for (const d of dots) {
      if (!match(d)) continue;
      const b = Math.min(BINS - 1, Math.floor(yearToT(d.innovation.year) * BINS));
      bins[b][d.groupOrder]++;
    }
    let max = 1;
    for (const b of bins) max = Math.max(max, b.reduce((a, c) => a + c, 0));
    return { bins, max };
  }, [dots, match]);

  const axisRef = useRef<HTMLDivElement>(null);
  const [axisW, setAxisW] = useState(800);
  useEffect(() => {
    const el = axisRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAxisW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // keep only ticks whose labels don't collide (≈6.2px per character at 11px)
  const ticks = useMemo(() => {
    const out: { y: number; label: string; left: number; edge: boolean }[] = [];
    let prevRight = -Infinity;
    for (const y of AXIS_TICKS) {
      const label = yearShort(y);
      const w = label.length * 6.2;
      const x = yearToT(y) * axisW;
      const edge = x - w / 2 < 0; // too close to the start to centre: align left instead
      const left = edge ? x : x - w / 2;
      if (left - prevRight < 10 || left + w > axisW) continue;
      out.push({ y, label, left: yearToT(y), edge });
      prevRight = left + w;
    }
    return out;
  }, [axisW]);

  const t0 = yearToT(range[0]), t1 = yearToT(range[1]);
  const activeEra = ERAS.find((e) => e.from === range[0] && e.to === range[1])?.id ?? (range[0] === MIN_YEAR && range[1] === MAX_YEAR ? "all" : null);
  const H = 44;
  const full = range[0] === MIN_YEAR && range[1] === MAX_YEAR;

  // drag the selected stretch of the histogram to move the whole window through time
  const histRef = useRef<HTMLDivElement>(null);
  const moving = useRef<{ x0: number; a: number; b: number } | null>(null);
  const tAt = (clientX: number) => {
    const r = histRef.current!.getBoundingClientRect();
    return (clientX - r.left) / Math.max(1, r.width);
  };
  const onHistDown = (e: React.PointerEvent) => {
    if (full) return;
    const t = tAt(e.clientX);
    if (t < t0 - 0.01 || t > t1 + 0.01) return;
    moving.current = { x0: t, a: t0, b: t1 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onHistMove = (e: React.PointerEvent) => {
    const m = moving.current;
    if (!m) return;
    const w = m.b - m.a;
    const a = Math.min(1 - w, Math.max(0, m.a + tAt(e.clientX) - m.x0));
    onRange([tToYear(a), tToYear(a + w)]);
  };
  const onHistUp = () => (moving.current = null);

  const playButton = (
    <Button
      variant={inSheet ? "default" : "subtle"}
      size={inSheet ? "icon" : "icon-sm"}
      onClick={onPlay}
      aria-label={playing ? "Pause" : "Play through history"}
      title={playing ? "Pause" : "Play through history"}
      className={inSheet ? "size-11" : undefined}
    >
      {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 translate-x-px fill-current" />}
    </Button>
  );
  const eraChips = <EraChips range={range} onRange={onRange} />;

  return (
    <section
      aria-label="Timeline"
      className={cn(
        inSheet ? "" : "glass absolute z-10 rounded-3xl transition-[right,left] duration-300",
        !inSheet && (isMobile ? "inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] px-3 pt-2.5 pb-2" : "bottom-4 px-4 pt-3 pb-2.5"),
      )}
      style={isMobile || inSheet ? undefined : { right: 16 + rightInset, left: 16 + leftInset }}
    >
      {inSheet ? (
        <div className="flex items-center gap-3">
          {playButton}
          <div className="min-w-0 flex-1 text-[1.0625rem] font-semibold">{ERAS.find((e) => e.id === activeEra)?.label ?? (playing ? "Playing" : "Custom range")}</div>
          <div className="shrink-0 text-right text-[0.8125rem] leading-tight text-muted-foreground tabular">
            <div>{yearShort(range[0])} – {yearShort(range[1])}</div>
            <div className="text-[0.75rem]">{fmtInt(stats.innovations)} innovations</div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          {playButton}
          {eraChips}
          {!isMobile && (
            <div className="shrink-0 pl-2 text-right text-[0.8125rem] leading-tight tabular">
              <div className="font-medium">{yearShort(range[0])} – {yearShort(range[1])}</div>
              <div className="text-[0.75rem] text-muted-foreground">{fmtInt(stats.innovations)} innovations</div>
            </div>
          )}
        </div>
      )}

      <div className="relative mt-2" data-no-sheet-drag>
        <div
          ref={histRef}
          onPointerDown={onHistDown}
          onPointerMove={onHistMove}
          onPointerUp={onHistUp}
          onPointerCancel={onHistUp}
          className={cn("relative", !full && "cursor-grab touch-none active:cursor-grabbing")}
          title={full ? undefined : "Drag to move the time window"}
        >
        {!full && (
          <span
            className="pointer-events-none absolute inset-y-0 rounded-md bg-[var(--fill)]"
            style={{ left: `${t0 * 100}%`, width: `${Math.max(0.4, (t1 - t0) * 100)}%` }}
            aria-hidden
          />
        )}
        <svg viewBox={`0 0 ${BINS} ${H}`} preserveAspectRatio="none" className="relative block h-11 w-full" aria-hidden>
          {bins.map((b, i) => {
            const inRange = (i + 0.5) / BINS >= t0 - 0.5 / BINS && (i + 0.5) / BINS <= t1 + 0.5 / BINS;
            let y = H;
            return (
              <g key={i} opacity={inRange ? 1 : 0.2}>
                {b.map((c, g) => {
                  if (!c) return null;
                  const h = Math.max(0.9, (c / max) * (H - 2));
                  y -= h;
                  return <rect key={g} x={i + 0.12} y={y} width={0.76} height={h} fill={`var(--g-${GROUPS[g].id})`} />;
                })}
              </g>
            );
          })}
        </svg>
        </div>
        <Slider
          className="mt-1.5"
          min={0}
          max={1000}
          step={1}
          minStepsBetweenThumbs={2}
          value={[Math.round(t0 * 1000), Math.round(t1 * 1000)]}
          onValueChange={(v) => onRange([tToYear(v[0] / 1000), tToYear(v[1] / 1000)])}
          thumbLabels={["Start year", "End year"]}
          valueText={(v) => fmtYear(tToYear(v / 1000))}
          bubble={(v) => yearShort(tToYear(v / 1000))}
        />
        <div ref={axisRef} className={cn("relative mt-1.5 h-4 text-[0.6875rem] text-muted-foreground tabular", inSheet && "hidden")}>
          {ticks.map((t) => (
            <span key={t.y} className={cn("absolute whitespace-nowrap", !t.edge && "-translate-x-1/2")} style={{ left: `${t.left * 100}%` }}>
              {t.label}
            </span>
          ))}
        </div>
        {isMobile && !inSheet && (
          <div className="mt-0.5 text-center text-[0.75rem] text-muted-foreground tabular">
            {yearShort(range[0])} – {yearShort(range[1])} · {fmtInt(stats.innovations)} innovations
          </div>
        )}
      </div>
    </section>
  );
}
