"use client";
import { useMemo } from "react";
import { ArrowRight, ArrowUpRight, Award as AwardIcon, ChevronRight, MapPin, X } from "lucide-react";
import type { AtlasData } from "@/lib/data";
import type { Person } from "@/lib/types";
import { imageUrl, isPhoto, type Images } from "@/lib/images";
import { GROUP_BY_ID, PRIZE_BY_ID } from "@/lib/taxonomy";
import { ageLabel, cn, fmtInt, fmtYearShort, lifespan, personAwards, placeLine, wikiUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SharePopover } from "./share-popover";
import { SaveButton } from "./library-ui";
import { Portrait } from "./media";
import { CardBar, useCollapse, type Back } from "./place-panel";
import { PlaceName } from "./detail-panel";
import { ItemMenu } from "./item-menu";

export type PersonProps = {
  name: string;
  data: AtlasData;
  images: Images | null;
  isMobile: boolean;
  back: Back;
  onClose: () => void;
  onSelect: (id: string) => void;
  onPerson: (name: string) => void;
  onPlace: (id: string) => void;
  shareUrl: () => string;
};

/** Everything the atlas knows about one person, as an artist page in Apple Music: portrait and name, then the work. */
export function PersonBody({ name, data, images, isMobile, back, onClose, onSelect, onPerson, onPlace, shareUrl }: PersonProps) {
  const works = useMemo(() => data.byPerson.get(name) ?? [], [data, name]);
  const person: Person | undefined = works[0]?.people.find((p) => p.name === name);

  const info = useMemo(() => {
    const prizes = works.flatMap((w) => personAwards(w, name)).sort((a, b) => a.year - b.year);
    const places = new Map<string, { label: string; n: number; loc: (typeof works)[number]["location"] }>();
    for (const w of works) {
      const key = `${w.location.place}|${w.location.country}`;
      const cur = places.get(key);
      if (cur) cur.n++; else places.set(key, { label: placeLine(w.location), n: 1, loc: w.location });
    }
    const coworkers = new Map<string, { p: Person; n: number }>();
    for (const w of works)
      for (const p of w.people)
        if (p.name !== name) {
          const c = coworkers.get(p.name);
          if (c) c.n++; else coworkers.set(p.name, { p, n: 1 });
        }
    return { prizes, places: [...places.values()].sort((a, b) => b.n - a.n), coworkers: [...coworkers.values()].sort((a, b) => b.n - a.n || a.p.name.localeCompare(b.p.name)) };
  }, [works, name]);

  const pic = person?.wiki ? images?.[person.wiki] : undefined;
  const [compact, onScroll] = useCollapse(pic && isPhoto(pic) ? 290 : 90);

  if (!person) return null;
  const g = GROUP_BY_ID[person.group];
  const portrait = person.wiki ? images?.[person.wiki] : undefined;
  const life = lifespan(person);
  const born = person.birthplace ? placeLine(person.birthplace) : null;
  const heritage = placeLine(person.heritage);

  const header = (
    <CardBar back={back} title={person.name} compact={compact} isMobile={isMobile}>
      <SaveButton item={{ kind: "person", id: person.name }} title={person.name} />
      <SharePopover getUrl={shareUrl} title={person.name} label={`Share ${person.name}`} note="Opens the atlas on this person." variant="glass" size="icon-sm" />
      <Button variant="glass" size="icon-sm" onClick={onClose} aria-label="Close">
        <X className="size-4" />
      </Button>
    </CardBar>
  );

  const titleBlock = (
    <>
      <h2 className="font-display text-[1.875rem] leading-[1.05] font-bold tracking-[-0.025em] [text-wrap:balance]">{person.name}</h2>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[0.9375rem] opacity-80">
        {life && <span className="tabular">{life}</span>}
        {life && <span aria-hidden>·</span>}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full shadow-[0_0_0_1.5px_rgba(255,255,255,0.6)]" style={{ background: `var(--g-${g.id})` }} />
          {person.ethnicity}
        </span>
      </p>
    </>
  );

  const photo = portrait && isPhoto(portrait);

  return (
    <div className={cn("relative", !isMobile && "flex min-h-0 flex-1 flex-col")}>
      {header}
      <div onScroll={isMobile ? undefined : onScroll} className={cn(!isMobile && "thin-scroll flex-1 overflow-y-auto overscroll-contain pb-6")}>
        {photo ? (
          <div className={cn("relative overflow-hidden bg-[var(--fill)]", isMobile ? "mx-4 mt-1 h-[300px] rounded-3xl" : "h-[340px]")}>
            {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnails in a static export */}
            <img src={imageUrl(portrait, 420)} alt="" referrerPolicy="no-referrer" className="size-full object-cover object-[50%_22%]" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-5 pt-24 pb-4 text-white">{titleBlock}</div>
          </div>
        ) : (
          <div className={cn("flex items-end gap-4 px-5", isMobile ? "pt-2" : "pt-16")}>
            <Portrait entry={portrait} name={person.name} group={person.group} size={84} />
            <div className="min-w-0 pb-1">{titleBlock}</div>
          </div>
        )}

        <div className="px-5">
          {info.prizes.length > 0 && (
            <ul className="mt-4 space-y-1.5">
              {info.prizes.map((a) => (
                <li key={a.prize + a.year} className="flex items-center gap-2 text-[0.9375rem] font-medium tabular">
                  <AwardIcon className="size-[18px] shrink-0 text-gold" strokeWidth={1.8} aria-hidden />
                  {PRIZE_BY_ID[a.prize]?.label} <span className="font-normal text-muted-foreground">{a.year}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 rounded-2xl bg-[var(--fill)] px-4 py-3 text-[0.875rem] leading-snug">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0">
                <div className="font-semibold">
                  {born && born !== info.places[0]?.label ? (
                    <>
                      {born.split(",")[0]} <ArrowRight className="inline size-3.5 align-[-2px]" aria-label="to" /> {info.places[0]?.label.split(",")[0]}
                    </>
                  ) : (
                    info.places[0]?.label
                  )}
                </div>
                <div className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                  {person.birthplace ? <>Born in <PlaceName p={person.birthplace} data={data} onPlace={onPlace} /></> : "Birthplace not recorded"}
                  {` · heritage ${heritage === born ? "there too" : heritage}`}
                  {person.heritage.precision !== "city" && " (approximate)"}
                </div>
                {info.places.length > 0 && (
                  <div className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                    {info.places.length === 1 && works.length > 1 ? `All ${works.length} works happened in ` : "Worked in "}
                    {info.places.map((p, i) => (
                      <span key={p.label}>
                        {i > 0 && "; "}
                        <PlaceName p={p.loc} data={data} onPlace={onPlace} />
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {person.heritageNote && <p className="mt-2.5 border-t border-[var(--hairline)] pt-2.5 text-[0.8125rem] leading-relaxed text-muted-foreground">{person.heritageNote}</p>}
          </div>

          <h3 className="mt-8 mb-1 text-[1.1875rem] font-semibold tracking-[-0.02em]">
            Work in the atlas <span className="font-normal text-muted-foreground tabular">{fmtInt(works.length)}</span>
          </h3>
          <ul className="-mx-2">
            {works.map((w) => (
              <li key={w.id} className="border-t border-[var(--hairline)] first:border-t-0">
                <ItemMenu item={{ kind: "inv", id: w.id }} title={w.title}>
                  <button onClick={() => onSelect(w.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-[var(--fill)]">
                    <span className="w-12 shrink-0 text-right text-[0.8125rem] text-muted-foreground tabular">{fmtYearShort(w.year)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.9375rem] leading-snug font-medium">{w.title}</span>
                      {(() => {
                        // this person's own entry on that work: their part may have its own year
                        const age = w.attribution === "culture" ? null : ageLabel(w.people.find((p) => p.name === name) ?? person, w);
                        return age && <span className="block text-[0.8125rem] text-muted-foreground first-letter:uppercase">{age}</span>;
                      })()}
                    </span>
                    {personAwards(w, name).length > 0 && <AwardIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label="Prize-winning" />}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                  </button>
                </ItemMenu>
              </li>
            ))}
          </ul>

          {info.coworkers.length > 0 && (
            <>
              <h3 className="mt-8 mb-1 text-[1.1875rem] font-semibold tracking-[-0.02em]">Worked with</h3>
              <ul className="-mx-2">
                {info.coworkers.slice(0, 12).map(({ p, n }) => (
                  <li key={p.name}>
                    <ItemMenu item={{ kind: "person", id: p.name }} title={p.name}>
                      <button onClick={() => onPerson(p.name)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[var(--fill)]">
                        <Portrait entry={p.wiki ? images?.[p.wiki] : undefined} name={p.name} group={p.group} size={36} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.9375rem] font-medium">{p.name}</span>
                          <span className="block truncate text-[0.8125rem] text-muted-foreground">{p.ethnicity}</span>
                        </span>
                        {n > 1 && <span className="text-[0.8125rem] text-muted-foreground tabular">{n} together</span>}
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                      </button>
                    </ItemMenu>
                  </li>
                ))}
              </ul>
            </>
          )}

          {person.wiki && (
            <a
              href={wikiUrl(person.wiki)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-1 rounded-full text-[0.875rem] font-medium text-[var(--accent)] hover:underline"
            >
              {person.name} on Wikipedia <ArrowUpRight className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
