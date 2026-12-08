"use client";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Dot } from "@/lib/types";
import { ERAS, GROUPS } from "@/lib/taxonomy";
import { ageIn, cn, fmtInt, haversineKm } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Tip = { x: number; y: number; title: string; body: string } | null;
type Counts = number[]; // people per heritage group, in GROUPS order

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const sum = (c: Counts) => c.reduce((a, b) => a + b, 0);

/** A thin 100% (or scaled) bar split into heritage segments, separated by 2px of surface. */
function StackedBar({ counts, scale, label, onTip }: { counts: Counts; scale: number; label: string; onTip: (t: Tip) => void }) {
  const total = sum(counts);
  return (
    <div className="flex h-3 gap-[2px] overflow-hidden rounded-[4px]" style={{ width: `${scale * 100}%` }}>
      {counts.map((c, g) =>
        c ? (
          <div
            key={g}
            className="h-full min-w-[2px] transition-opacity hover:opacity-80"
            style={{ flex: c, background: `var(--g-${GROUPS[g].id})` }}
            onPointerMove={(e) => onTip({ x: e.clientX, y: e.clientY, title: GROUPS[g].label, body: `${label}: ${pct(c, total)}% · ${fmtInt(c)} of ${fmtInt(total)} people` })}
            // a tap shows the numbers too, where there is no pointer to hover with
            onPointerDown={(e) => onTip({ x: e.clientX, y: e.clientY, title: GROUPS[g].label, body: `${label}: ${pct(c, total)}% · ${fmtInt(c)} of ${fmtInt(total)} people` })}
            onPointerLeave={(e) => { if (e.pointerType === "mouse") onTip(null); }}
          />
        ) : null,
      )}
    </div>
  );
}

/** The value a share q of the way through sorted numbers. */
const quantile = (xs: number[], q: number) => {
  const i = (xs.length - 1) * q, lo = Math.floor(i);
  return Math.round(xs[lo] + (xs[Math.ceil(i)] - xs[lo]) * (i - lo));
};

const AGE_MIN = 10, AGE_MAX = 90;
const ageX = (a: number) => `${((Math.min(AGE_MAX, Math.max(AGE_MIN, a)) - AGE_MIN) / (AGE_MAX - AGE_MIN)) * 100}%`;

type AgeRow = { id: string; label: string; n: number; q1: number; med: number; q3: number };

/** Per era, how old people were: a bar over the middle half of ages and a dot at the median, on one shared axis. */
function AgeChart({ rows, onTip }: { rows: AgeRow[]; onTip: (t: Tip) => void }) {
  const cols = "grid grid-cols-[92px_1fr_40px] items-center gap-3 sm:grid-cols-[110px_1fr_72px]";
  return (
    <div>
      <div className="space-y-3">
        {rows.map((r) => {
          const tip = (e: React.PointerEvent) =>
            onTip({ x: e.clientX, y: e.clientY, title: r.label, body: `Median age ${r.med} · middle half ${r.q1}–${r.q3} · ${fmtInt(r.n)} credits` });
          return (
            <div key={r.id} className={cols}>
              <span className="text-[0.8125rem] font-medium">{r.label}</span>
              {/* the hit area is the whole row's height, bigger than the marks */}
              <div
                className="relative h-5"
                role="img"
                aria-label={`${r.label}: median age ${r.med}, middle half ${r.q1} to ${r.q3}, ${r.n} credits`}
                onPointerMove={tip}
                onPointerDown={tip}
                onPointerLeave={(e) => { if (e.pointerType === "mouse") onTip(null); }}
              >
                <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--hairline)]" />
                <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[var(--accent)] opacity-35" style={{ left: ageX(r.q1), width: `calc(${ageX(r.q3)} - ${ageX(r.q1)})` }} />
                <div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)] shadow-[0_0_0_2px_var(--sheet)]" style={{ left: ageX(r.med) }} />
              </div>
              <span className="text-right text-[0.75rem] text-muted-foreground tabular">{r.med}</span>
            </div>
          );
        })}
      </div>
      <div className={cn(cols, "mt-1.5")} aria-hidden>
        <span />
        <div className="relative h-4 text-[0.6875rem] text-muted-foreground tabular">
          {[20, 40, 60, 80].map((a) => (
            <span key={a} className="absolute -translate-x-1/2" style={{ left: ageX(a) }}>{a}</span>
          ))}
        </div>
        <span className="text-right text-[0.6875rem] text-muted-foreground">median</span>
      </div>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-[var(--hairline)] pt-5">
      <h3 className="text-[1.1875rem] font-semibold tracking-[-0.02em]">{title}</h3>
      {note && <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function InsightsDialog({
  open, onOpenChange, dots, visible, visibleAll, filtersActive, hasWomen, onSelect, onPerson,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  dots: Dot[];
  visible: Uint8Array;
  /** Visibility ignoring the women filter (for the share-of-women chart). */
  visibleAll: Uint8Array;
  filtersActive: boolean;
  hasWomen: boolean;
  onSelect: (id: string) => void;
  /** Open a person's page. */
  onPerson: (name: string) => void;
}) {
  const [tip, setTip] = useState<Tip>(null);

  const s = useMemo(() => {
    if (!open) return null;
    const vis = dots.filter((d) => visible[d.index]);
    const eras = ERAS.filter((e) => e.id !== "all").map((e) => ({ ...e, counts: new Array<number>(GROUPS.length).fill(0), away: 0, n: 0, named: 0, women: 0, ages: [] as number[] }));
    const byPerson = new Map<string, { d: Dot; ids: Set<string> }>();
    const places = new Map<string, Counts>();
    const prize = new Array<number>(GROUPS.length).fill(0);
    const prizePeople = new Set<string>();
    let away = 0, bornAway = 0, withBirth = 0;
    const journeys = new Map<string, { d: Dot; km: number }>();
    const innovations = new Set<string>();
    for (const d of vis) {
      const inv = d.innovation, p = d.person;
      innovations.add(inv.id);
      const era = eras.find((e) => inv.year >= e.from && inv.year <= e.to);
      const isAway = inv.location.iso2 !== p.heritage.iso2;
      const age = inv.attribution === "culture" ? null : ageIn(p, p.workYear ?? inv.year);
      if (era) {
        era.counts[d.groupOrder]++; era.n++;
        if (isAway) era.away++;
        if (age != null) era.ages.push(age);
      }
      if (inv.attribution !== "culture") {
        const e = byPerson.get(p.name) ?? { d, ids: new Set<string>() };
        e.ids.add(inv.id);
        byPerson.set(p.name, e);
      }
      if (isAway) away++;
      if (p.birthplace) { withBirth++; if (p.birthplace.iso2 !== p.heritage.iso2) bornAway++; }
      const pl = places.get(inv.location.country) ?? new Array<number>(GROUPS.length).fill(0);
      pl[d.groupOrder]++;
      places.set(inv.location.country, pl);
      if (inv.awards?.some((a) => a.laureates?.includes(p.name)) && !prizePeople.has(p.name)) {
        prizePeople.add(p.name);
        prize[d.groupOrder]++;
      }
      if (inv.attribution !== "culture") {
        const km = haversineKm(p.heritage, inv.location);
        const prev = journeys.get(p.name);
        if (!prev || km > prev.km) journeys.set(p.name, { d, km });
      }
    }
    const topPlaces = [...places.entries()].map(([country, c]) => ({ country, c, n: sum(c) })).sort((a, b) => b.n - a.n).slice(0, 10);
    const longest = [...journeys.values()].sort((a, b) => b.km - a.km).slice(0, 8);
    const prolific = [...byPerson.values()].filter((e) => e.ids.size > 1).sort((a, b) => b.ids.size - a.ids.size || a.d.innovation.year - b.d.innovation.year).slice(0, 8);
    for (const d of dots) {
      if (!visibleAll[d.index] || d.innovation.attribution === "culture") continue;
      const era = eras.find((e) => d.innovation.year >= e.from && d.innovation.year <= e.to);
      if (era) { era.named++; if (d.person.woman) era.women++; }
    }
    const named = eras.reduce((a, e) => a + e.named, 0), womenTotal = eras.reduce((a, e) => a + e.women, 0);
    // ages: only eras with enough birth years to say something
    const allAges = eras.flatMap((e) => e.ages).sort((a, b) => a - b);
    const ages: AgeRow[] = eras
      .filter((e) => e.ages.length >= 5)
      .map((e) => {
        const xs = e.ages.sort((a, b) => a - b);
        return { id: e.id, label: e.label, n: xs.length, q1: quantile(xs, 0.25), med: quantile(xs, 0.5), q3: quantile(xs, 0.75) };
      });
    return {
      people: vis.length, innovations: innovations.size, away, bornAway, withBirth,
      ages, ageMedian: allAges.length ? quantile(allAges, 0.5) : 0, ageN: allAges.length,
      eras: eras.filter((e) => e.n > 0), womenEras: eras.filter((e) => e.named > 0), topPlaces, longest, prize, prizeTotal: prizePeople.size, prolific, named, womenTotal,
    };
  }, [open, dots, visible, visibleAll]);

  const placeMax = s ? Math.max(1, ...s.topPlaces.map((p) => p.n)) : 1;
  const prizeMax = s ? Math.max(1, ...s.prize) : 1;

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setTip(null); }}>
      {/* a tapped segment's numbers stay until the next tap or a scroll */}
      <DialogContent className="thin-scroll max-h-[90vh] max-w-4xl overflow-y-auto p-6 sm:p-8" onPointerDownCapture={() => setTip(null)} onScroll={() => setTip(null)}>
        <DialogTitle className="pr-10 font-display text-[1.75rem] leading-tight tracking-[-0.025em]">Insights</DialogTitle>
        <DialogDescription className="mt-1 text-[0.9375rem]">
          {filtersActive ? "For the innovations in the current view. Change the filters or time range to compare." : "Across the whole atlas. Filter by time, field, heritage or prize to compare."}
        </DialogDescription>

        {s && s.people === 0 && <p className="py-16 text-center text-muted-foreground">Nothing in view. Widen the filters to see insights.</p>}

        {s && s.people > 0 && (
          <div className="mt-6 space-y-7">
            {/* a row of figures, as at the top of an App Store page */}
            <div className="grid grid-cols-2 gap-y-4 border-y border-[var(--hairline)] py-4 sm:grid-cols-4">
              {[
                { v: fmtInt(s.innovations), l: "innovations" },
                { v: fmtInt(s.people), l: "people and cultures credited" },
                { v: `${pct(s.away, s.people)}%`, l: "did the work outside their heritage country" },
                { v: `${pct(s.bornAway, s.withBirth)}%`, l: "were born outside their heritage country" },
              ].map((t) => (
                <div key={t.l} className="px-4 odd:pl-0 sm:odd:pl-4 sm:first:pl-0 sm:border-l sm:border-[var(--hairline)] sm:first:border-l-0">
                  <div className="font-display text-[1.75rem] leading-none font-semibold tracking-tight tabular">{t.v}</div>
                  <div className="mt-1.5 text-[0.8125rem] leading-snug text-muted-foreground">{t.l}</div>
                </div>
              ))}
            </div>

            <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 pt-1" aria-label="Legend">
              {GROUPS.map((g) => (
                <li key={g.id} className="flex items-center gap-1.5 text-[0.75rem] text-muted-foreground">
                  <span className="size-2.5 rounded-full" style={{ background: `var(--g-${g.id})` }} />
                  {g.label}
                </li>
              ))}
            </ul>

            <Section title="Who was credited, era by era" note="Share of credited people by heritage. Point at or tap a segment for the numbers.">
              <div className="space-y-3">
                {s.eras.map((e) => (
                  <div key={e.id} className="grid grid-cols-[92px_1fr_64px] items-center gap-3 sm:grid-cols-[110px_1fr_72px]">
                    <span className="text-[0.8125rem] font-medium">{e.label}</span>
                    <StackedBar counts={e.counts} scale={1} label={e.label} onTip={setTip} />
                    <span className="text-right text-[0.75rem] text-muted-foreground tabular">{fmtInt(e.n)}</span>
                  </div>
                ))}
              </div>
            </Section>

            <div className="grid gap-x-10 gap-y-7 md:grid-cols-2">
              <Section title="Away from home" note="People who did their work outside their heritage country.">
                <div className="space-y-2.5">
                  {s.eras.map((e) => {
                    const p = pct(e.away, e.n);
                    return (
                      <div key={e.id} className="grid grid-cols-[92px_1fr_40px] items-center gap-3">
                        <span className="text-[0.8125rem]">{e.label}</span>
                        <div className="h-3 rounded-[4px] bg-[var(--fill)]" title={`${e.label}: ${fmtInt(e.away)} of ${fmtInt(e.n)} people`}>
                          <div className="h-full rounded-[4px] bg-[var(--accent)]" style={{ width: `${Math.max(p, 0.5)}%` }} />
                        </div>
                        <span className="text-right text-[0.75rem] text-muted-foreground tabular">{p}%</span>
                      </div>
                    );
                  })}
                </div>
              </Section>

              <Section title="Where the work happened" note="Top countries, split by the heritage of the people who worked there.">
                <div className="space-y-2.5">
                  {s.topPlaces.map((p) => (
                    <div key={p.country} className="grid grid-cols-[108px_1fr_40px] items-center gap-3">
                      <span className="truncate text-[0.8125rem]" title={p.country}>{p.country}</span>
                      <StackedBar counts={p.c} scale={p.n / placeMax} label={p.country} onTip={setTip} />
                      <span className="text-right text-[0.75rem] text-muted-foreground tabular">{fmtInt(p.n)}</span>
                    </div>
                  ))}
                </div>
              </Section>
            </div>

            <div className="grid gap-x-10 gap-y-7 md:grid-cols-2">
              <Section title="Longest journeys" note="From heritage to where the work was done. Select one to open it.">
                <ol className="-mx-2">
                  {s.longest.map(({ d, km }) => (
                    <li key={d.person.name}>
                      <button onClick={() => onSelect(d.innovation.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-[var(--fill-strong)]">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--g-${d.group})` }} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.8125rem] font-medium">{d.person.name}</span>
                          <span className="flex items-center gap-1 truncate text-[0.75rem] text-muted-foreground">
                            {d.person.heritage.country} <ArrowRight className="size-3 shrink-0" /> {d.innovation.location.country}
                          </span>
                        </span>
                        <span className="shrink-0 text-[0.75rem] text-muted-foreground tabular">{fmtInt(Math.round(km / 100) * 100)} km</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </Section>

              {s.prizeTotal > 0 ? (
                <Section title="Prize winners by heritage" note={`${fmtInt(s.prizeTotal)} laureates in view: Nobel Prizes in the sciences, Turing Award, Fields Medal and Abel Prize.`}>
                  <div className="space-y-2.5">
                    {GROUPS.map((g, i) => (
                      <div key={g.id} className="grid grid-cols-[132px_1fr_40px] items-center gap-3">
                        <span className="truncate text-[0.8125rem]" title={g.label}>{g.short}</span>
                        <div className="h-3">
                          <div
                            className="h-full min-w-[2px] rounded-[4px]"
                            style={{ width: `${(s.prize[i] / prizeMax) * 100}%`, background: `var(--g-${g.id})`, opacity: s.prize[i] ? 1 : 0 }}
                            title={`${g.label}: ${fmtInt(s.prize[i])} laureates`}
                          />
                        </div>
                        <span className="text-right text-[0.75rem] text-muted-foreground tabular">{fmtInt(s.prize[i])}</span>
                      </div>
                    ))}
                  </div>
                </Section>
              ) : (
                <Section title="Prize winners by heritage" note="No prize-winning work in the current view." >
                  <p className="text-[0.8125rem] text-muted-foreground">Widen the time range to the 20th century or later.</p>
                </Section>
              )}
            </div>

            <div className="grid gap-x-10 gap-y-7 md:grid-cols-2">
              {hasWomen && (
                <Section title="Women credited" note={`${fmtInt(s.womenTotal)} of ${fmtInt(s.named)} named people in view (${pct(s.womenTotal, s.named)}%). Share by era:`}>
                  <div className="space-y-2.5">
                    {s.womenEras.map((e) => {
                      const p = e.named ? (e.women / e.named) * 100 : 0;
                      return (
                        <div key={e.id} className="grid grid-cols-[92px_1fr_40px] items-center gap-3">
                          <span className="text-[0.8125rem]">{e.label}</span>
                          <div className="h-3 rounded-[4px] bg-[var(--fill)]" title={`${e.label}: ${fmtInt(e.women)} of ${fmtInt(e.named)} named people`}>
                            <div className="h-full rounded-[4px] bg-[var(--accent)]" style={{ width: `${Math.max(p, 0.5)}%` }} />
                          </div>
                          <span className="text-right text-[0.75rem] text-muted-foreground tabular">{Math.round(p)}%</span>
                        </div>
                      );
                    })}
                  </div>
                </Section>
              )}
              <Section title="Most credited people" note="People credited with more than one innovation in view. Select one to open their page.">
                {s.prolific.length === 0 ? (
                  <p className="text-[0.8125rem] text-muted-foreground">No one appears more than once in this view.</p>
                ) : (
                  <ol className="-mx-2">
                    {s.prolific.map(({ d, ids }) => (
                      <li key={d.person.name}>
                        <button onClick={() => onPerson(d.person.name)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-[var(--fill-strong)]">
                          <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--g-${d.group})` }} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.8125rem] font-medium">{d.person.name}</span>
                            <span className="block truncate text-[0.75rem] text-muted-foreground">{d.person.ethnicity}</span>
                          </span>
                          <span className="shrink-0 text-[0.75rem] text-muted-foreground tabular">{ids.size} innovations</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </Section>
            </div>

            {s.ages.length > 0 && (
              <Section
                title="Age at the time"
                note={`How old people were when they did their part: ${s.ageMedian} at the median, across ${fmtInt(s.ageN)} credits with a known birth year. Bars span the middle half of ages; dots mark the median.`}
              >
                <AgeChart rows={s.ages} onTip={setTip} />
              </Section>
            )}

            <p className="px-1 text-[0.75rem] leading-relaxed text-muted-foreground">
              These charts count who was documented and credited, which leans towards Europe and towards named individuals. Read them as a picture of the historical record, not of human ability.
            </p>
          </div>
        )}

        {tip && (
          <div
            className="glass-strong pointer-events-none fixed z-[60] rounded-xl px-3 py-2 text-[0.75rem] shadow-xl"
            style={{ left: Math.min(tip.x + 14, (typeof window !== "undefined" ? window.innerWidth : 1200) - 260), top: tip.y + 14, maxWidth: 250 }}
            role="tooltip"
          >
            <div className="font-semibold">{tip.title}</div>
            <div className="text-muted-foreground tabular">{tip.body}</div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
