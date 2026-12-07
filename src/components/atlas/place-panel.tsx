"use client";
import { useMemo, useState } from "react";
import { ArrowUpRight, Award as AwardIcon, ChevronLeft, ChevronRight, MapPin, X } from "lucide-react";
import type { AtlasData } from "@/lib/data";
import type { PlaceInfo } from "@/lib/places";
import type { Person } from "@/lib/types";
import { imageUrl, isPhoto, type Images } from "@/lib/images";
import { GROUPS, GROUP_BY_ID, type GroupId } from "@/lib/taxonomy";
import { yearToT } from "@/lib/timescale";
import { cn, fmtInt, fmtYearShort, haversineKm, wikiUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SharePopover } from "./share-popover";
import { SaveButton } from "./library-ui";
import { Portrait } from "./media";
import { ItemMenu } from "./item-menu";

export type Back = { label: string; onBack: () => void } | null;

export type PlaceProps = {
  place: PlaceInfo;
  data: AtlasData;
  images: Images | null;
  /** Title of the place's Wikipedia article, when one was found. */
  wiki: string | null;
  isMobile: boolean;
  back: Back;
  onClose: () => void;
  onSelect: (id: string) => void;
  onPerson: (name: string) => void;
  onPlace: (id: string) => void;
  shareUrl: () => string;
  /** Inside a tour on iPhone: the tour has its own close button. */
  embedded?: boolean;
};

/** The back button shared by every card: the previous card's name, as in iOS. */
export function BackButton({ back, className }: { back: NonNullable<Back>; className?: string }) {
  return (
    <button
      onClick={back.onBack}
      className={cn(
        "glass flex h-8 max-w-[70%] items-center gap-1 rounded-full pr-3 pl-2 text-[0.875rem] font-medium outline-none hover:bg-[var(--glass-hover)] focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
    >
      <ChevronLeft className="size-4 shrink-0" />
      <span className="truncate">{back.label}</span>
    </button>
  );
}

/**
 * A card's top bar on larger screens: it floats over the picture, then turns into a title bar once the title has
 * scrolled away, as in iOS. On iPhone it's the sheet's grab area.
 */
export function CardBar({ back, title, compact, isMobile, children }: { back: Back; title: string; compact: boolean; isMobile: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2",
        isMobile ? "px-4 pb-1" : "absolute inset-x-0 top-0 z-10 px-4 pt-3 pb-2.5 transition-[background-color,box-shadow] duration-200",
        !isMobile && compact && "bg-background/90 shadow-[0_0.5px_0_var(--hairline)] backdrop-blur-xl",
      )}
      data-sheet-handle
    >
      {back && <BackButton back={back} className="max-w-[45%] shrink-0" />}
      <div aria-hidden className={cn("min-w-0 flex-1 truncate text-center text-[0.9375rem] font-semibold transition-opacity duration-200", !isMobile && compact ? "opacity-100" : "opacity-0")}>
        {title}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">{children}</div>
    </div>
  );
}

/** Whether a card has scrolled past `at` pixels, and the scroll handler that tracks it. */
export function useCollapse(at: number) {
  const [compact, setCompact] = useState(false);
  const onScroll = (e: React.UIEvent<HTMLElement>) => {
    const c = e.currentTarget.scrollTop > at;
    if (c !== compact) setCompact(c);
  };
  return [compact, onScroll] as const;
}

const SHOW = 8;

/** A place, as a place card in Maps: its picture, what happened here, who came here and from where, who was born here. */
export function PlaceBody({ place, data, images, wiki, isMobile, back, onClose, onSelect, onPerson, onPlace, shareUrl, embedded }: PlaceProps) {
  const [allWorks, setAllWorks] = useState(false);
  const [allBorn, setAllBorn] = useState(false);

  const info = useMemo(() => {
    // everyone credited with work here, once each
    const people = new Map<string, Person>();
    for (const w of place.works) for (const p of w.people) if (!people.has(p.name)) people.set(p.name, p);
    const perGroup = new Map<GroupId, number>();
    for (const p of people.values()) perGroup.set(p.group, (perGroup.get(p.group) ?? 0) + 1);
    // where the named ones were born
    const named = place.works.filter((w) => w.attribution !== "culture").flatMap((w) => w.people);
    const seen = new Set<string>();
    let known = 0, elsewhere = 0;
    const from = new Map<string, number>();
    for (const p of named) {
      if (seen.has(p.name) || !p.birthplace) continue;
      seen.add(p.name);
      known++;
      if (data.places.of(p.birthplace) === place) continue;
      elsewhere++;
      const c = p.birthplace.country === place.country ? `elsewhere in ${place.country}` : p.birthplace.country;
      from.set(c, (from.get(c) ?? 0) + 1);
    }
    const origins = [...from.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    // when: works across the atlas's timescale, between the first and the last
    const ts = place.works.map((w) => yearToT(w.year));
    const t0 = Math.min(...ts), t1 = Math.max(...ts);
    const BINS = 28;
    const bins = new Array(BINS).fill(0);
    for (const t of ts) bins[t1 > t0 ? Math.min(BINS - 1, Math.floor(((t - t0) / (t1 - t0)) * BINS)) : 0]++;
    // other places with work within a short drive
    const nearby = data.places.places
      .filter((p) => p !== place && p.works.length > 0)
      .map((p) => ({ p, km: haversineKm(p, place) }))
      .filter((x) => x.km < 90)
      .sort((a, b) => b.p.works.length - a.p.works.length || a.km - b.km)
      .slice(0, 5);
    return { people: people.size, perGroup, known, elsewhere, origins, bins, nearby };
  }, [place, data]);

  const photoEntry = wiki ? images?.[wiki] : undefined;
  const photo = photoEntry && isPhoto(photoEntry) ? photoEntry : undefined;
  const first = place.works[0], last = place.works[place.works.length - 1];
  const span = first ? (first.year === last.year ? fmtYearShort(first.year) : `${fmtYearShort(first.year)}–${fmtYearShort(last.year)}`) : null;
  const total = [...info.perGroup.values()].reduce((a, b) => a + b, 0);
  const groups = GROUPS.filter((g) => info.perGroup.get(g.id as GroupId)).sort((a, b) => (info.perGroup.get(b.id as GroupId) ?? 0) - (info.perGroup.get(a.id as GroupId) ?? 0));
  const maxBin = Math.max(1, ...info.bins);
  const [compact, onScroll] = useCollapse(photo ? 250 : 90);

  const header = (
    <CardBar back={back} title={place.name} compact={compact} isMobile={isMobile}>
      <SaveButton item={{ kind: "place", id: place.id }} title={place.name} />
      <SharePopover getUrl={shareUrl} title={place.name} label={`Share ${place.name}`} note="Opens the atlas on this place." variant="glass" size="icon-sm" />
      <Button variant="glass" size="icon-sm" onClick={onClose} aria-label="Close">
        <X className="size-4" />
      </Button>
    </CardBar>
  );

  const title = (
    <>
      <h2 className="font-display text-[1.875rem] leading-[1.05] font-bold tracking-[-0.025em] [text-wrap:balance]">{place.name}</h2>
      <p className="mt-1 text-[0.9375rem] opacity-80">{place.name === place.country ? "Region" : place.country}</p>
    </>
  );

  const stat = (label: string, value: string) => (
    <div className="min-w-0 flex-1 px-3 first:pl-0 last:pr-0">
      <div className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className="mt-0.5 text-[1rem] leading-tight font-semibold tabular">{value}</div>
    </div>
  );

  return (
    <div className={cn("relative", !isMobile && "flex min-h-0 flex-1 flex-col", embedded && "mt-5")}>
      {!embedded && header}
      <div onScroll={isMobile ? undefined : onScroll} className={cn(!isMobile && "thin-scroll flex-1 overflow-y-auto overscroll-contain pb-6")}>
        {photo ? (
          <div className={cn("relative overflow-hidden bg-[var(--fill)]", isMobile ? "mx-4 mt-1 h-[230px] rounded-3xl" : "h-[300px]")}>
            {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnails in a static export */}
            <img src={imageUrl(photo, 420)} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
            {!embedded && <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-5 pt-20 pb-4 text-white">{title}</div>}
          </div>
        ) : (
          <div className={cn("flex items-end gap-4 px-5", isMobile ? "pt-2" : "pt-16")}>
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[var(--fill)]">
              <MapPin className="size-7 text-[var(--accent)]" aria-hidden />
            </span>
            <div className="min-w-0 pb-0.5">{title}</div>
          </div>
        )}

        <div className="px-5">
          <div className="mt-4 flex divide-x divide-[var(--hairline)] border-y border-[var(--hairline)] py-3">
            {stat("Innovations", fmtInt(place.works.length))}
            {place.born.length ? stat("Born here", fmtInt(place.born.length)) : stat("People", fmtInt(info.people))}
            {span ? stat("Years", span) : stat("People", fmtInt(info.people))}
          </div>

          {total > 0 && (
            <section className="mt-7" aria-label="Who worked here">
              <h3 className="text-[1.1875rem] font-semibold tracking-[-0.02em]">Who worked here</h3>
              <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                {fmtInt(info.people)} {info.people === 1 ? "person or culture" : "people and cultures"}, by heritage
              </p>
              <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full" role="img" aria-label={groups.map((g) => `${g.label} ${info.perGroup.get(g.id as GroupId)}`).join(", ")}>
                {groups.map((g) => (
                  <span key={g.id} style={{ width: `${((info.perGroup.get(g.id as GroupId) ?? 0) / total) * 100}%`, background: `var(--g-${g.id})` }} />
                ))}
              </div>
              <ul className="mt-2.5 space-y-1">
                {groups.slice(0, 4).map((g) => (
                  <li key={g.id} className="flex items-center gap-2 text-[0.8125rem]">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: `var(--g-${g.id})` }} />
                    <span className="min-w-0 flex-1 truncate">{GROUP_BY_ID[g.id as GroupId].label}</span>
                    <span className="text-muted-foreground tabular">{fmtInt(info.perGroup.get(g.id as GroupId) ?? 0)}</span>
                  </li>
                ))}
              </ul>
              {info.known > 0 && (
                <div className="mt-3 border-t border-[var(--hairline)] pt-3">
                  <p className="text-[0.875rem] font-medium">
                    {info.elsewhere === 0
                      ? info.known === 1 ? "Born here too." : `All ${fmtInt(info.known)} were born here.`
                      : `${fmtInt(info.elsewhere)} of ${fmtInt(info.known)} came from elsewhere`}
                  </p>
                  {info.origins.length > 0 && (
                    <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
                      {info.origins.slice(0, 6).map(([c, n], i) => (
                        <span key={c}>
                          {i > 0 && ", "}
                          {c} <span className="tabular">{n}</span>
                        </span>
                      ))}
                      {info.origins.length > 6 && ` and ${info.origins.length - 6} more`}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {place.works.length >= 3 && (
            <section className="mt-8" aria-label="When">
              <h3 className="text-[1.1875rem] font-semibold tracking-[-0.02em]">When</h3>
              <div className="mt-2 flex h-12 items-end gap-[2px]" aria-hidden>
                {info.bins.map((n, i) => (
                  <span key={i} className="min-w-0 flex-1 rounded-[2px] bg-[var(--accent)]" style={{ height: n ? `${Math.max(10, (n / maxBin) * 100)}%` : 2, opacity: n ? 0.85 : 0.18 }} />
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[0.75rem] text-muted-foreground tabular">
                <span>{fmtYearShort(first.year)}</span>
                <span>{fmtYearShort(last.year)}</span>
              </div>
            </section>
          )}

          {place.works.length > 0 && (
            <>
              <h3 className="mt-8 mb-1 text-[1.1875rem] font-semibold tracking-[-0.02em]">
                Innovations here <span className="font-normal text-muted-foreground tabular">{fmtInt(place.works.length)}</span>
              </h3>
              <ul className="-mx-2">
                {(allWorks ? place.works : place.works.slice(0, SHOW)).map((w) => (
                  <li key={w.id} className="border-t border-[var(--hairline)] first:border-t-0">
                    <ItemMenu item={{ kind: "inv", id: w.id }} title={w.title}>
                      <button onClick={() => onSelect(w.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-[var(--fill)]">
                        <span className="w-14 shrink-0 text-right text-[0.8125rem] text-muted-foreground tabular">{fmtYearShort(w.year)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.9375rem] leading-snug font-medium">{w.title}</span>
                          <span className="block truncate text-[0.8125rem] text-muted-foreground">{w.people.map((p) => p.name).join(", ")}</span>
                        </span>
                        {w.awards?.length ? <AwardIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label="Prize-winning" /> : null}
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                      </button>
                    </ItemMenu>
                  </li>
                ))}
              </ul>
              {place.works.length > SHOW && (
                <button onClick={() => setAllWorks((v) => !v)} className="mt-1 text-[0.875rem] font-medium text-[var(--accent)] hover:underline">
                  {allWorks ? "Show fewer" : `Show all ${fmtInt(place.works.length)}`}
                </button>
              )}
            </>
          )}

          {place.born.length > 0 && (
            <>
              <h3 className="mt-8 mb-1 text-[1.1875rem] font-semibold tracking-[-0.02em]">
                Born here <span className="font-normal text-muted-foreground tabular">{fmtInt(place.born.length)}</span>
              </h3>
              <ul className="-mx-2">
                {(allBorn ? place.born : place.born.slice(0, SHOW)).map(({ person: p, works }) => {
                  const where = [...new Set(works.map((w) => data.places.of(w.location)).filter((x) => x && x !== place).map((x) => x!.name.split(",")[0]))];
                  return (
                    <li key={p.name}>
                      <ItemMenu item={{ kind: "person", id: p.name }} title={p.name}>
                        <button onClick={() => onPerson(p.name)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[var(--fill)]">
                          <Portrait entry={p.wiki ? images?.[p.wiki] : undefined} name={p.name} group={p.group} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.9375rem] font-medium">{p.name}</span>
                            <span className="block truncate text-[0.8125rem] text-muted-foreground">
                              {where.length ? `Worked in ${where.slice(0, 2).join(" and ")}${where.length > 2 ? ` and ${where.length - 2} more` : ""}` : "Worked here"}
                            </span>
                          </span>
                          <span className="shrink-0 text-[0.8125rem] text-muted-foreground tabular">{p.born != null ? fmtYearShort(p.born) : ""}</span>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                        </button>
                      </ItemMenu>
                    </li>
                  );
                })}
              </ul>
              {place.born.length > SHOW && (
                <button onClick={() => setAllBorn((v) => !v)} className="mt-1 text-[0.875rem] font-medium text-[var(--accent)] hover:underline">
                  {allBorn ? "Show fewer" : `Show all ${fmtInt(place.born.length)}`}
                </button>
              )}
            </>
          )}

          {info.nearby.length > 0 && (
            <>
              <h3 className="mt-8 mb-1 text-[1.1875rem] font-semibold tracking-[-0.02em]">Nearby</h3>
              <ul className="-mx-2">
                {info.nearby.map(({ p, km }) => (
                  <li key={p.id}>
                    <ItemMenu item={{ kind: "place", id: p.id }} title={p.name}>
                      <button onClick={() => onPlace(p.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[var(--fill)]">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--fill)]">
                          <MapPin className="size-4 text-[var(--accent)]" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.9375rem] font-medium">{p.name}</span>
                          <span className="block truncate text-[0.8125rem] text-muted-foreground tabular">
                            {fmtInt(Math.max(1, Math.round(km)))} km · {fmtInt(p.works.length)} {p.works.length === 1 ? "innovation" : "innovations"}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                      </button>
                    </ItemMenu>
                  </li>
                ))}
              </ul>
            </>
          )}

          {wiki && (
            <a href={wikiUrl(wiki)} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-1 text-[0.875rem] font-medium text-[var(--accent)] hover:underline">
              {wiki} on Wikipedia <ArrowUpRight className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
