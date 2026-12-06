"use client";
import { useMemo } from "react";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, List, MapPin, Sprout, Baby, X, Hammer } from "lucide-react";
import type { AtlasData } from "@/lib/data";
import type { Innovation, Person } from "@/lib/types";
import { CATEGORY_BY_ID, GROUP_BY_ID } from "@/lib/taxonomy";
import { cn, fmtInt, fmtYear, haversineKm } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function lifespan(p: Person) {
  if (p.born == null && p.died == null) return null;
  const b = p.born == null ? "?" : fmtYear(p.born);
  if (p.died == null) return p.born != null && p.born > 1900 ? `born ${b}` : b;
  return `${b} – ${fmtYear(p.died)}`;
}

function placeLine(p: { place: string; country: string }) {
  if (!p.place || p.place === p.country) return p.country;
  if (p.place.toLowerCase().includes(p.country.toLowerCase())) return p.place;
  return `${p.place}, ${p.country}`;
}

function Journey({ person, inv }: { person: Person; inv: Innovation }) {
  const steps = [
    { icon: Sprout, label: "Heritage", value: placeLine(person.heritage), note: person.heritage.precision === "city" ? null : person.heritage.precision === "country" ? "country-level" : "regional, approximate" },
    ...(person.birthplace ? [{ icon: Baby, label: "Born", value: placeLine(person.birthplace), note: null }] : []),
    { icon: Hammer, label: inv.attribution === "culture" ? "Where" : "Made", value: placeLine(inv.location), note: null },
  ];
  const km = Math.round(haversineKm(person.heritage, inv.location) / 10) * 10;
  return (
    <div>
      <ol className="relative space-y-3">
        {steps.map((s, i) => (
          <li key={s.label} className="relative flex gap-3">
            {i < steps.length - 1 && <span className="absolute top-7 bottom-[-12px] left-[13px] w-px bg-[var(--hairline)]" aria-hidden />}
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--fill)]">
              <s.icon className="size-3.5 text-muted-foreground" />
            </span>
            <div className="min-w-0 pt-0.5">
              <div className="text-[12px] text-muted-foreground">{s.label}{s.note && <span> · {s.note}</span>}</div>
              <div className="text-[14px] leading-snug">{s.value}</div>
            </div>
          </li>
        ))}
      </ol>
      {km >= 50 && (
        <p className="mt-3 text-[12px] text-muted-foreground tabular">{fmtInt(km)} km from heritage to where the work happened</p>
      )}
    </div>
  );
}

function PersonCard({ person, inv }: { person: Person; inv: Innovation }) {
  const g = GROUP_BY_ID[person.group];
  const life = lifespan(person);
  return (
    <article className="rounded-2xl bg-[var(--fill)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[16px] leading-snug font-semibold">{person.name}</h3>
          {life && <p className="text-[13px] text-muted-foreground tabular">{life}</p>}
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--glass-strong)] px-2.5 py-1 text-[12px] font-medium shadow-[0_0_0_0.5px_var(--glass-border)]">
          <span className="size-2 rounded-full" style={{ background: `var(--g-${g.id})` }} />
          {person.ethnicity}
        </span>
        <span className="text-[12px] text-muted-foreground">{g.label}</span>
      </div>
      <div className="mt-4">
        <Journey person={person} inv={inv} />
      </div>
      {person.heritageNote && <p className="mt-3 border-t border-[var(--hairline)] pt-3 text-[13px] leading-relaxed text-muted-foreground">{person.heritageNote}</p>}
    </article>
  );
}

export function DetailPanel({
  inv, data, isMobile, onClose, onSelect, onPrev, onNext, onBackToList, position, count,
}: {
  inv: Innovation;
  data: AtlasData;
  isMobile: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onBackToList: () => void;
  position: number;
  count: number;
}) {
  const cat = CATEGORY_BY_ID[inv.category];
  const Icon = cat?.icon ?? MapPin;

  // nearby in time, sharing a heritage group with this innovation's people
  const related = useMemo(() => {
    const gs = new Set(inv.people.map((p) => p.group));
    const span = inv.year < 0 ? 600 : inv.year < 1500 ? 150 : inv.year < 1900 ? 40 : 15;
    return data.innovations
      .filter((o) => o.id !== inv.id && Math.abs(o.year - inv.year) <= span && o.people.some((p) => gs.has(p.group)))
      .sort((a, b) => Math.abs(a.year - inv.year) - Math.abs(b.year - inv.year))
      .slice(0, 5);
  }, [data, inv]);

  const motionProps = isMobile
    ? { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } }
    : { initial: { x: 40, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: 40, opacity: 0 } };

  return (
    <motion.aside
      {...motionProps}
      transition={{ type: "spring", stiffness: 380, damping: 36 }}
      aria-label={`Details: ${inv.title}`}
      className={cn(
        "glass-strong absolute z-30 flex flex-col overflow-hidden",
        isMobile ? "inset-x-0 bottom-0 h-[56vh] rounded-t-[28px] pb-[env(safe-area-inset-bottom)]" : "top-[88px] right-4 bottom-4 w-[420px] rounded-[28px]",
      )}
    >
      {isMobile && <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-[var(--fill-strong)]" aria-hidden />}
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={onBackToList} aria-label="Back to list" title="List view">
            <List className="size-4" />
          </Button>
          {count > 1 && position >= 0 && (
            <>
              <Button variant="ghost" size="icon-sm" onClick={onPrev} aria-label="Previous innovation" title="Previous (←)">
                <ChevronLeft className="size-4" />
              </Button>
              <span className="text-[12px] text-muted-foreground tabular">{fmtInt(position + 1)} / {fmtInt(count)}</span>
              <Button variant="ghost" size="icon-sm" onClick={onNext} aria-label="Next innovation" title="Next (→)">
                <ChevronRight className="size-4" />
              </Button>
            </>
          )}
        </div>
        <Button variant="subtle" size="icon-sm" onClick={onClose} aria-label="Close details">
          <X className="size-4" />
        </Button>
      </div>

      <div className="thin-scroll flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-6">
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <span className="grid size-6 place-items-center rounded-lg bg-[var(--fill-strong)]">
            <Icon className="size-3.5 text-foreground" />
          </span>
          <span>{cat?.label}</span>
          <span aria-hidden>·</span>
          <span className="tabular">{inv.yearLabel}</span>
        </div>
        <h2 className="mt-2.5 font-display text-[28px] leading-[1.08] font-semibold tracking-[-0.025em] [text-wrap:balance]">{inv.title}</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-foreground/85">{inv.summary}</p>

        <div className="mt-5 flex items-center gap-2 text-[13px] text-muted-foreground">
          <MapPin className="size-3.5" />
          <span>{placeLine(inv.location)}</span>
        </div>

        <h3 className="mt-6 mb-2.5 text-[13px] font-semibold">
          {inv.attribution === "culture" ? "Credited to" : inv.people.length > 1 ? `The people · ${inv.people.length}` : "The person"}
        </h3>
        <div className="space-y-3">
          {inv.people.map((p, i) => (
            <PersonCard key={`${p.name}-${i}`} person={p} inv={inv} />
          ))}
        </div>

        {related.length > 0 && (
          <>
            <h3 className="mt-7 mb-1.5 text-[13px] font-semibold">Around the same time, same heritage</h3>
            <ul className="-mx-2">
              {related.map((r) => (
                <li key={r.id}>
                  <button onClick={() => onSelect(r.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[var(--fill)]">
                    <span className="w-14 shrink-0 text-right text-[12px] text-muted-foreground tabular">{r.year < 0 ? `${Math.abs(r.year)} BCE` : r.year}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px]">{r.title}</span>
                    <span className="flex shrink-0 -space-x-1">
                      {r.people.slice(0, 4).map((p, i) => (
                        <span key={i} className="size-2.5 rounded-full shadow-[0_0_0_1.5px_var(--glass-strong)]" style={{ background: `var(--g-${p.group})` }} />
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </motion.aside>
  );
}
