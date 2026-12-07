"use client";
import { useMemo, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Award as AwardIcon, BookOpen, Bookmark, ChevronLeft, ChevronRight, List, MapPin, Share, Sprout, Baby, X, Hammer } from "lucide-react";
import type { AtlasData } from "@/lib/data";
import type { Innovation, Person } from "@/lib/types";
import type { Images } from "@/lib/images";
import { CATEGORY_BY_ID, GROUP_BY_ID, PRIZE_BY_ID } from "@/lib/taxonomy";
import { cn, fmtInt, fmtYearShort, haversineKm, hostOf, lifespan, personAwards, placeLine, wikiSearchUrl, wikiUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SharePopover } from "./share-popover";
import { SaveButton } from "./library-ui";
import { HeroImage, Portrait } from "./media";
import { BackButton, type Back } from "./place-panel";

type PlaceLink = { data: AtlasData; onPlace: (id: string) => void };

/** A place name that opens the place's page (plain text when the place has none). */
export function PlaceName({ p, data, onPlace, className }: PlaceLink & { p: { place: string; country: string; lat: number; lng: number }; className?: string }) {
  const info = data.places.of(p);
  if (!info) return <span className={className}>{placeLine(p)}</span>;
  return (
    <button
      onClick={() => onPlace(info.id)}
      title={`Open ${info.name}`}
      className={cn("rounded-sm text-left underline decoration-[var(--hairline)] underline-offset-[3px] hover:decoration-current focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none", className)}
    >
      {placeLine(p)}
    </button>
  );
}

function Journey({ person, inv, data, onPlace }: { person: Person; inv: Innovation } & PlaceLink) {
  const steps = [
    { icon: Sprout, label: "Heritage", value: placeLine(person.heritage), note: person.heritage.precision === "city" ? null : person.heritage.precision === "country" ? "country-level" : "regional, approximate" },
    ...(person.birthplace ? [{ icon: Baby, label: "Born", value: <PlaceName p={person.birthplace} data={data} onPlace={onPlace} />, note: null }] : []),
    { icon: Hammer, label: inv.attribution === "culture" ? "Where" : "Made", value: <PlaceName p={inv.location} data={data} onPlace={onPlace} />, note: null },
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

function PersonCard({ person, inv, data, images, onSelect, onPerson, onPlace }: { person: Person; inv: Innovation; data: AtlasData; images: Images | null; onSelect: (id: string) => void; onPerson: (name: string) => void; onPlace: (id: string) => void }) {
  const g = GROUP_BY_ID[person.group];
  const life = lifespan(person);
  const won = personAwards(inv, person.name);
  const isCulture = inv.attribution === "culture";
  const also = isCulture ? [] : (data.byPerson.get(person.name) ?? []).filter((o) => o.id !== inv.id);
  const portrait = person.wiki ? images?.[person.wiki] : undefined;
  return (
    <article className="rounded-2xl bg-[var(--fill)] p-4">
      <div className="flex items-center gap-3">
        {!isCulture && <Portrait entry={portrait} name={person.name} group={person.group} size={44} />}
        <div className="min-w-0 flex-1">
          <h3 className="text-[16px] leading-snug font-semibold">
            {isCulture ? (
              person.name
            ) : (
              <button
                onClick={() => onPerson(person.name)}
                title={`Open ${person.name}`}
                className="group/name inline-flex items-center gap-0.5 rounded-sm text-left hover:underline hover:decoration-[var(--hairline)] hover:underline-offset-4 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {person.name}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground opacity-60 group-hover/name:opacity-100" aria-hidden />
              </button>
            )}
          </h3>
          {life && <p className="text-[13px] text-muted-foreground tabular">{life}</p>}
        </div>
        {person.wiki && (
          <a
            href={wikiUrl(person.wiki)}
            target="_blank"
            rel="noopener noreferrer"
            title={`${person.wiki} on Wikipedia`}
            aria-label={`${person.name} on Wikipedia`}
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-[var(--fill-strong)] hover:text-foreground"
          >
            <ArrowUpRight className="size-4" />
          </a>
        )}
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
        <Journey person={person} inv={inv} data={data} onPlace={onPlace} />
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
          {also.length > 6 && (
            <button onClick={() => onPerson(person.name)} className="mt-1 px-0 text-[13px] font-medium text-[var(--accent)] hover:underline">
              All {fmtInt(also.length + 1)} works
            </button>
          )}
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

/** A large tappable action, as in the row under a place's name in Maps. */
function Action({ icon, label, primary, ...rest }: { icon: ReactNode; label: string; primary?: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      {...rest}
      className={cn(
        "flex h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[13px] font-semibold transition-transform outline-none active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:size-[19px]",
        primary ? "bg-[var(--accent)] text-white" : "bg-[var(--fill)] text-[var(--accent)]",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

export type DetailProps = {
  inv: Innovation;
  data: AtlasData;
  images: Images | null;
  isMobile: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onPerson: (name: string) => void;
  onPlace: (id: string) => void;
  back: Back;
  /** Inside a tour on iPhone: the tour shows the title, so the card starts with its pictures. */
  embedded?: boolean;
  onPrev: () => void;
  onNext: () => void;
  onBackToList: () => void;
  position: number;
  count: number;
  shareUrl: () => string;
};

/** The innovation card: in the side panel on larger screens, in the sheet on iPhone. */
export function DetailBody({ inv, data, images, isMobile, onClose, onSelect, onPerson, onPlace, back, embedded, onPrev, onNext, onBackToList, position, count, shareUrl }: DetailProps) {
  const cat = CATEGORY_BY_ID[inv.category];
  const Icon = cat?.icon ?? MapPin;
  const hero = inv.wiki ? images?.[inv.wiki] : undefined;
  const wikiHref = inv.wiki ? wikiUrl(inv.wiki) : wikiSearchUrl(inv.title);
  const shareNote = "Opens the atlas on this innovation.";

  // nearby in time, sharing a heritage group with this innovation's people
  const related = useMemo(() => {
    const gs = new Set(inv.people.map((p) => p.group));
    const span = inv.year < 0 ? 600 : inv.year < 1500 ? 150 : inv.year < 1900 ? 40 : 15;
    return data.innovations
      .filter((o) => o.id !== inv.id && Math.abs(o.year - inv.year) <= span && o.people.some((p) => gs.has(p.group)))
      .sort((a, b) => Math.abs(a.year - inv.year) - Math.abs(b.year - inv.year))
      .slice(0, 5);
  }, [data, inv]);

  const awards = inv.awards && inv.awards.length > 0 && (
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
  );

  const rest = (
    <>
      <h3 className="mt-6 mb-2.5 text-[13px] font-semibold">
        {inv.attribution === "culture" ? "Credited to" : inv.people.length > 1 ? `The people · ${inv.people.length}` : "The person"}
      </h3>
      <div className="space-y-3">
        {inv.people.map((p, i) => (
          <PersonCard key={`${p.name}-${i}`} person={p} inv={inv} data={data} images={images} onSelect={onSelect} onPerson={onPerson} onPlace={onPlace} />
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
    </>
  );

  if (isMobile) {
    // iPhone: title first, then a row of actions and a strip of photos, as on a place card in Maps
    const portraits = inv.attribution === "culture" ? [] : inv.people.filter((p) => p.wiki && images?.[p.wiki]);
    return (
      <div className={cn("px-5", embedded ? "mt-5 border-t border-[var(--hairline)] pt-1" : "pt-1")}>
        {!embedded && (
          <>
            {back && <BackButton back={back} className="mb-2.5" />}
            <div className="flex items-start gap-2" data-sheet-handle>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[26px] leading-[1.1] font-bold tracking-[-0.025em] [text-wrap:balance]">{inv.title}</h2>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  {cat?.label} · <span className="tabular">{inv.yearLabel}</span> · <PlaceName p={inv.location} data={data} onPlace={onPlace} />
                </p>
              </div>
              <Button variant="subtle" size="icon-sm" onClick={onClose} aria-label="Close" className="mt-0.5">
                <X className="size-4" />
              </Button>
            </div>
            <div className="mt-4 flex gap-2.5">
              <Action primary icon={<BookOpen />} label="Wikipedia" onClick={() => window.open(wikiHref, "_blank", "noopener,noreferrer")} />
              <SaveButton
                item={{ kind: "inv", id: inv.id }}
                title={inv.title}
                side="top"
                align="center"
                trigger={(saved) => <Action icon={<Bookmark className={cn(saved && "fill-current")} />} label={saved ? "Saved" : "Save"} />}
              />
              <SharePopover getUrl={shareUrl} title={inv.title} label="Share this innovation" note={shareNote} side="top" align="center" trigger={<Action icon={<Share />} label="Share" />} />
              <Action icon={<ArrowRight />} label="Next" onClick={onNext} disabled={count < 2} />
            </div>
          </>
        )}
        {(hero || portraits.length > 0) && (
          <div className="-mx-5 mt-4 flex snap-x gap-2.5 overflow-x-auto scroll-px-5 px-5 scrollbar-none">
            {hero && <HeroImage key={hero[0]} entry={hero} alt={inv.title} width={300} className="h-[150px] w-[220px] shrink-0 snap-start" />}
            {portraits.map((p) => (
              <HeroImage key={p.name} entry={images![p.wiki!]} alt={p.name} width={120} credit={false} label={p.name.split(" ").slice(-1)[0]} onOpen={() => onPerson(p.name)} className="h-[150px] w-[112px] shrink-0 snap-start" />
            ))}
          </div>
        )}
        <p className="mt-4 text-[16px] leading-relaxed text-foreground/90">{inv.summary}</p>
        {awards}
        {rest}
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1">
        {back ? (
          <BackButton back={back} />
        ) : (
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
        )}
        <div className="flex items-center gap-1">
          <SaveButton item={{ kind: "inv", id: inv.id }} title={inv.title} variant="ghost" />
          <SharePopover getUrl={shareUrl} title={inv.title} label="Share this innovation" note={shareNote} variant="ghost" size="icon-sm" />
          <Button variant="subtle" size="icon-sm" onClick={onClose} aria-label="Close details">
            <X className="size-4" />
          </Button>
        </div>
      </div>

      <div className="thin-scroll flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-6">
        {hero && <HeroImage key={hero[0]} entry={hero} alt={inv.title} className="mb-4 aspect-[16/10] w-full" />}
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
        {awards}
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-2">
            <MapPin className="size-3.5" />
            <PlaceName p={inv.location} data={data} onPlace={onPlace} className="text-foreground/80" />
          </span>
          <a
            href={wikiHref}
            target="_blank"
            rel="noopener noreferrer"
            title={inv.wiki ? `Wikipedia: ${inv.wiki}` : "Search Wikipedia"}
            className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-medium text-[var(--accent)] hover:bg-[var(--fill)]"
          >
            {inv.wiki ? "Read on Wikipedia" : "Search Wikipedia"} <ArrowUpRight className="size-3.5" />
          </a>
        </div>
        {rest}
      </div>
    </>
  );
}
