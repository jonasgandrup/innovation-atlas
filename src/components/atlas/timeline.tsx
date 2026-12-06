"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Dot, Innovation } from "@/lib/types";
import { ERAS, GROUPS, type GroupId } from "@/lib/taxonomy";
import { AXIS_TICKS, MAX_YEAR, MIN_YEAR, tToYear, yearToT } from "@/lib/timescale";
import { cn, fmtInt, fmtYearShort as yearShort } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import type { Stats } from "./atlas";

const BINS = 110;


export function Timeline({
  dots, groups, match, range, onRange, playing, onPlay, stats, rightInset, isMobile,
}: {
  dots: Dot[];
  groups: Set<GroupId>;
  /** Every filter except time (fields, awards). */
  match: (inv: Innovation) => boolean;
  range: [number, number];
  onRange: (r: [number, number]) => void;
  playing: boolean;
  onPlay: () => void;
  stats: Stats;
  rightInset: number;
  isMobile: boolean;
}) {
  // stacked counts per bin and heritage group (time filter not applied: this is the overview)
  const { bins, max } = useMemo(() => {
    const bins = Array.from({ length: BINS }, () => new Array<number>(GROUPS.length).fill(0));
    for (const d of dots) {
      if (!groups.has(d.group) || !match(d.innovation)) continue;
      const b = Math.min(BINS - 1, Math.floor(yearToT(d.innovation.year) * BINS));
      bins[b][d.groupOrder]++;
    }
    let max = 1;
    for (const b of bins) max = Math.max(max, b.reduce((a, c) => a + c, 0));
    return { bins, max };
  }, [dots, groups, match]);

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

  return (
    <section
      aria-label="Timeline"
      className={cn("glass absolute z-10 rounded-3xl transition-[right] duration-300", isMobile ? "inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] px-3 pt-2.5 pb-2" : "bottom-4 left-4 px-4 pt-3 pb-2.5")}
      style={isMobile ? undefined : { right: 16 + rightInset }}
    >
      <div className="flex items-center gap-2">
        <Button variant="subtle" size="icon-sm" onClick={onPlay} aria-label={playing ? "Pause" : "Play through history"} title={playing ? "Pause" : "Play through history"}>
          {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 translate-x-px fill-current" />}
        </Button>
        <div className="-my-1 flex min-w-0 flex-1 gap-1 overflow-x-auto py-1 scrollbar-none">
          {ERAS.map((e) => (
            <button
              key={e.id}
              onClick={() => onRange([e.from, e.to])}
              aria-pressed={activeEra === e.id}
              className={cn(
                "h-8 shrink-0 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                activeEra === e.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-[var(--fill)] hover:text-foreground",
              )}
            >
              {e.label}
            </button>
          ))}
        </div>
        {!isMobile && (
          <div className="shrink-0 pl-2 text-right text-[13px] leading-tight tabular">
            <div className="font-medium">{yearShort(range[0])} – {yearShort(range[1])}</div>
            <div className="text-[12px] text-muted-foreground">{fmtInt(stats.innovations)} innovations</div>
          </div>
        )}
      </div>

      <div className="relative mt-2">
        <svg viewBox={`0 0 ${BINS} ${H}`} preserveAspectRatio="none" className="block h-11 w-full" aria-hidden>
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
        <Slider
          className="mt-1.5"
          min={0}
          max={1000}
          step={1}
          minStepsBetweenThumbs={2}
          value={[Math.round(t0 * 1000), Math.round(t1 * 1000)]}
          onValueChange={(v) => onRange([tToYear(v[0] / 1000), tToYear(v[1] / 1000)])}
          thumbLabels={["Start year", "End year"]}
        />
        <div ref={axisRef} className="relative mt-1.5 h-4 text-[11px] text-muted-foreground tabular">
          {ticks.map((t) => (
            <span key={t.y} className={cn("absolute whitespace-nowrap", !t.edge && "-translate-x-1/2")} style={{ left: `${t.left * 100}%` }}>
              {t.label}
            </span>
          ))}
        </div>
        {isMobile && (
          <div className="mt-0.5 text-center text-[12px] text-muted-foreground tabular">
            {yearShort(range[0])} – {yearShort(range[1])} · {fmtInt(stats.innovations)} innovations
          </div>
        )}
      </div>
    </section>
  );
}
