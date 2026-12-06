"use client";
import { useMemo } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Award as AwardIcon, BookOpen, ChevronLeft, ChevronRight, List, MapPin, Sprout, Baby, X, Hammer } from "lucide-react";
import type { AtlasData } from "@/lib/data";
import type { Innovation, Person } from "@/lib/types";
import { CATEGORY_BY_ID, GROUP_BY_ID, PRIZE_BY_ID } from "@/lib/taxonomy";
import { cn, fmtInt, fmtYear, fmtYearShort, haversineKm, hostOf, personAwards, wikiSearchUrl, wikiUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SharePopover } from "./share-popover";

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

function PersonCard({ person, inv, data, onSelect }: { person: Person; inv: Innovation; data: AtlasData; onSelect: (id: string) => void }) {
  const g = GROUP_BY_ID[person.group];
  const life = lifespan(person);
  const won = personAwards(inv, person.name);
  const also = inv.attribution === "culture" ? [] : (data.byPerson.get(person.name) ?? []).filter((o) => o.id !== inv.id);
  return (
    <article className="rounded-2xl bg-[var(--fill)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[16px] leading-snug font-semibold">
            {person.wiki ? (
              <a
                href={wikiUrl(person.wiki)}
                target="_blank"
                rel="noopener noreferrer"
                title={`${person.wiki} on Wikipedia`}
                className="group/name inline-flex items-baseline gap-0.5 rounded-sm hover:underline hover:decoration-[var(--hairline)] hover:underline-offset-4 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {person.name}
                <ArrowUpRight className="size-3.5 self-center text-muted-foreground opacity-60 group-hover/name:opacity-100" aria-label="(Wikipedia)" />
              </a>
            ) : (
              person.name
            )}
          </h3>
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
      {won.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {won.map((a) => (
            <span key={a.prize + a.year} className="inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-[12px] font-medium text-background tabular">
              <AwardIcon className="size-3" aria-hidden />
              {PRIZE_BY_ID[a.prize]?.short} {a.year}
            </span>
          ))}
        </div>
      )}
      <div className="mt-4">
        <Journey person={person} inv={inv} />
      </div>
      {person.heritageNote && <p className="mt-3 border-t border-[var(--hairline)] pt-3 text-[13px] leading-relaxed text-muted-foreground">{person.heritageNote}</p>}
      {also.length > 0 && (
        <div className="mt-3 border-t border-[var(--hairline)] pt-2.5">
          <div className="text-[12px] text-muted-foreground">Also in the atlas</div>
          <ul className="-mx-2 mt-1">
            {also.slice(0, 6).map((o) => (
              <li key={o.id}>
                <button onClick={() => onSelect(o.id)} className="flex w-full items-baseline gap-2.5 rounded-lg px-2 py-1 text-left hover:bg-[var(--fill-strong)]">
                  <span className="w-12 shrink-0 text-right text-[12px] text-muted-foreground tabular">{fmtYearShort(o.year)}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px]">{o.title}</span>
                  {o.awards?.length ? <AwardIcon className="size-3 shrink-0 text-muted-foreground" aria-label="Prize-winning" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

function Sources({ inv }: { inv: Innovation }) {
  const people = inv.attribution === "culture" ? [] : inv.people.filter((p) => p.wiki);
  const items = [
    ...(inv.wiki ? [{ title: inv.wiki, url: wikiUrl(inv.wiki), host: "Wikipedia" }] : []),
    ...people.map((p) => ({ title: p.wiki!, url: wikiUrl(p.wiki!), host: "Wikipedia" })),
    ...(inv.sources ?? []).filter((s) => /^https:\/\//.test(s.url)).map((s) => ({ title: s.title, url: s.url, host: hostOf(s.url) })),
  ];
  const seen = new Set<string>();
  const list = items.filter((x) => !seen.has(x.url) && seen.add(x.url));
  if (!list.length) return null;
  return (
    <section className="mt-7 border-t border-[var(--hairline)] pt-4" aria-labelledby="sources-h">
      <h3 id="sources-h" className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold">
        <BookOpen className="size-3.5 text-muted-foreground" aria-hidden /> Sources
      </h3>
      <ul className="-mx-2">
        {list.map((x) => (
          <li key={x.url}>
            <a
              href={x.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-baseline gap-2 rounded-lg px-2 py-1 text-[13px] hover:bg-[var(--fill)]"
            >
              <span className="min-w-0 flex-1 truncate">{x.title}</span>
              <span className="shrink-0 text-[12px] text-muted-foreground">{x.host}</span>
              <ArrowUpRight className="size-3 shrink-0 self-center text-muted-foreground" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DetailPanel({
  inv, data, isMobile, onClose, onSelect, onPrev, onNext, onBackToList, position, count, shareUrl,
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
  shareUrl: (withSelection?: boolean) => string;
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
        <div className="flex items-center gap-1">
          <SharePopover getUrl={() => shareUrl(true)} label="Share this innovation" variant="ghost" size="icon-sm" />
          <Button variant="subtle" size="icon-sm" onClick={onClose} aria-label="Close details">
            <X className="size-4" />
          </Button>
        </div>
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

        {inv.awards && inv.awards.length > 0 && (
          <ul className="mt-5 space-y-2">
            {inv.awards.map((a) => (
              <li key={a.prize + a.year} className="flex gap-3 rounded-2xl bg-[var(--fill)] px-3.5 py-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background">
                  <AwardIcon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="text-[14px] leading-snug font-semibold">
                    {PRIZE_BY_ID[a.prize]?.label} <span className="font-normal text-muted-foreground tabular">{a.year}</span>
                  </div>
                  {a.laureates && a.laureates.length > 0 && <div className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{a.laureates.join(", ")}</div>}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-2">
            <MapPin className="size-3.5" />
            <span>{placeLine(inv.location)}</span>
          </span>
          <a
            href={inv.wiki ? wikiUrl(inv.wiki) : wikiSearchUrl(inv.title)}
            target="_blank"
            rel="noopener noreferrer"
            title={inv.wiki ? `Wikipedia: ${inv.wiki}` : "Search Wikipedia"}
            className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-medium text-[var(--accent)] hover:bg-[var(--fill)]"
          >
            {inv.wiki ? "Read on Wikipedia" : "Search Wikipedia"} <ArrowUpRight className="size-3.5" />
          </a>
        </div>

        <h3 className="mt-6 mb-2.5 text-[13px] font-semibold">
          {inv.attribution === "culture" ? "Credited to" : inv.people.length > 1 ? `The people · ${inv.people.length}` : "The person"}
        </h3>
        <div className="space-y-3">
          {inv.people.map((p, i) => (
            <PersonCard key={`${p.name}-${i}`} person={p} inv={inv} data={data} onSelect={onSelect} />
          ))}
        </div>

        {related.length > 0 && (
          <>
            <h3 className="mt-7 mb-1.5 text-[13px] font-semibold">Around the same time, same heritage</h3>
            <ul className="-mx-2">
              {related.map((r) => (
                <li key={r.id}>
                  <button onClick={() => onSelect(r.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[var(--fill)]">
                    <span className="w-14 shrink-0 text-right text-[12px] text-muted-foreground tabular">{fmtYearShort(r.year)}</span>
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

        <Sources inv={inv} />
      </div>
    </motion.aside>
  );
}
