"use client";
import { useMemo, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { Innovation, Person } from "@/lib/types";
import type { AtlasData } from "@/lib/data";
import { imageUrl, isPhoto, type Images, type PlaceWiki } from "@/lib/images";
import type { PlaceInfo } from "@/lib/places";
import { Award, ChevronRight, MapPin } from "lucide-react";
import { CATEGORY_BY_ID, PRIZE_BY_ID } from "@/lib/taxonomy";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn, fmtInt, fmtYearShort, lifespan, shortDate } from "@/lib/utils";
import { Portrait } from "./media";
import { useThisYear } from "./this-year";
import { ItemMenu } from "./item-menu";

const yearCell = fmtYearShort;

type PersonHit = { person: Person; works: Innovation[]; s: number };

const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function SearchDialog({
  open, onOpenChange, data, images, placeWiki, onSelect, onPerson, onPlace,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  data: AtlasData;
  images: Images | null;
  placeWiki: PlaceWiki | null;
  onSelect: (id: string) => void;
  onPerson: (name: string) => void;
  onPlace: (id: string) => void;
}) {
  const innovations = data.innovations;
  const [q, setQ] = useState("");
  const thisYear = useThisYear(data, 5);
  const index = useMemo(
    () =>
      innovations.map((inv) => ({
        inv,
        hay: norm([inv.title, inv.category, inv.location.place, inv.location.country, ...inv.people.flatMap((p) => [p.name, p.ethnicity, p.heritage.country, p.heritage.place, p.birthplace?.place ?? "", p.birthplace?.country ?? ""]), ...(inv.awards ?? []).flatMap((a) => [PRIZE_BY_ID[a.prize]?.label ?? "", `prize ${a.year}`])]
          .join(" ")),
      })),
    [innovations],
  );
  // named people (not cultures), searched by name, as Spotlight puts a contact above documents
  const people = useMemo(
    () =>
      [...data.byPerson].map(([name, works]) => ({
        person: works[0].people.find((p) => p.name === name)!,
        works,
        words: norm(name).split(/[\s\-.]+/).filter(Boolean),
        hay: norm(name),
      })),
    [data],
  );
  const peopleHits = useMemo(() => {
    const terms = norm(q).trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return [] as PersonHit[];
    const out: PersonHit[] = [];
    for (const p of people) {
      if (!terms.every((t) => p.hay.includes(t))) continue;
      const wordStarts = terms.filter((t) => p.words.some((w) => w.startsWith(t))).length;
      const s = (p.hay.startsWith(terms.join(" ")) ? 3 : 0) + (wordStarts === terms.length ? 2 : 0);
      out.push({ person: p.person, works: p.works, s });
    }
    return out.sort((a, b) => b.s - a.s || b.works.length - a.works.length || a.person.name.localeCompare(b.person.name)).slice(0, 8);
  }, [q, people]);
  // places, by their name or any other name the data uses for them ("Bell Labs" finds Murray Hill)
  const placeIndex = useMemo(
    () => data.places.places.map((p) => ({ p, name: norm(p.name), hay: norm([p.name, p.country, ...p.aliases].join(" ")) })),
    [data],
  );
  const placeHits = useMemo(() => {
    const t = norm(q).trim();
    if (!t) return [] as { p: PlaceInfo; s: number }[];
    const terms = t.split(/\s+/);
    const out: { p: PlaceInfo; s: number }[] = [];
    for (const x of placeIndex) {
      if (!terms.every((w) => x.hay.includes(w))) continue;
      const s = (x.name === t ? 4 : 0) + (x.name.startsWith(t) ? 3 : 0) + (x.name.split(/[\s,()-]+/).some((w) => w.startsWith(terms[0])) ? 1 : 0);
      if (s > 0) out.push({ p: x.p, s });
    }
    return out.sort((a, b) => b.s - a.s || b.p.works.length + b.p.born.length - (a.p.works.length + a.p.born.length)).slice(0, 4);
  }, [q, placeIndex]);
  const results = useMemo(() => {
    const terms = norm(q).trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return index.slice(-40).reverse().map((r) => r.inv);
    const scored: { inv: Innovation; s: number }[] = [];
    for (const r of index) {
      if (!terms.every((t) => r.hay.includes(t))) continue;
      const title = norm(r.inv.title);
      const s = (title.startsWith(terms[0]) ? 3 : 0) + (title.includes(terms.join(" ")) ? 2 : 0) + (r.inv.people.some((p) => norm(p.name).includes(terms.join(" "))) ? 2 : 0);
      scored.push({ inv: r.inv, s });
    }
    return scored.sort((a, b) => b.s - a.s || a.inv.year - b.inv.year).slice(0, 80).map((r) => r.inv);
  }, [q, index]);

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setQ(""); }}>
      {/* a card under the toolbar on larger screens; on iPhone the whole screen, as search is in iOS */}
      <DialogContent
        showClose={false}
        sheet={false}
        className="top-[12vh] max-w-xl translate-y-0 overflow-hidden p-0 max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:flex max-sm:h-dvh max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:flex-col max-sm:rounded-none max-sm:border-0 max-sm:bg-[var(--sheet)] max-sm:shadow-none max-sm:backdrop-blur-none max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=open]:slide-in-from-bottom-4"
      >
        <DialogTitle className="sr-only">Search innovations, people and places</DialogTitle>
        <DialogPrimitive.Description className="sr-only">Search by innovation, person, ethnicity or place</DialogPrimitive.Description>
        <Command shouldFilter={false} loop className="max-sm:min-h-0 max-sm:flex-1">
          <CommandInput
            value={q}
            onValueChange={setQ}
            placeholder="Search the atlas"
            autoFocus
            cancel={
              <DialogPrimitive.Close className="hidden shrink-0 text-[1.0625rem] rounded-md text-[var(--accent)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:block">Cancel</DialogPrimitive.Close>
            }
          />
          <CommandList>
            <CommandEmpty>No matches for “{q}”.</CommandEmpty>
            {(() => {
              // the top hit is a person when their name is what was typed, else the best-matching innovation
              const topPerson = peopleHits[0] && peopleHits[0].s >= 2 ? peopleHits[0] : null;
              // a place is the top hit when its name is what was typed ("Paris", "Bell Labs" is not)
              const topPlace = !topPerson && placeHits[0] && placeHits[0].s >= 3 && placeHits[0].p.works.length > 0 ? placeHits[0].p : null;
              const topInv = !topPerson && !topPlace && q && results[0] ? results[0] : null;
              const restPeople = peopleHits.filter((p) => p !== topPerson).slice(0, 5);
              const restPlaces = placeHits.map((h) => h.p).filter((p) => p !== topPlace).slice(0, 3);
              const restInv = results.filter((r) => r !== topInv && (q || (!thisYear.picks.some((a) => a.inv === r) && !thisYear.week.some((a) => a.inv === r))));
              return (
                <>
                  {topPerson && (
                    <CommandGroup heading="Top hit">
                      <ItemMenu item={{ kind: "person", id: topPerson.person.name }} title={topPerson.person.name}>
                      <CommandItem value={`p:${topPerson.person.name}`} onSelect={() => onPerson(topPerson.person.name)} className="py-3">
                        <Portrait entry={topPerson.person.wiki ? images?.[topPerson.person.wiki] : undefined} name={topPerson.person.name} group={topPerson.person.group} size={48} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[1rem] font-semibold">{topPerson.person.name}</span>
                          <span className="block truncate text-[0.8125rem] text-muted-foreground">
                            Person · {[topPerson.person.ethnicity, lifespan(topPerson.person), `${topPerson.works.length} ${topPerson.works.length === 1 ? "innovation" : "innovations"}`].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </CommandItem>
                      </ItemMenu>
                    </CommandGroup>
                  )}
                  {topInv && (
                    <CommandGroup heading="Top hit">
                      <InvRow inv={topInv} images={images} onSelect={onSelect} />
                    </CommandGroup>
                  )}
                  {topPlace && (
                    <CommandGroup heading="Top hit">
                      <PlaceRow place={topPlace} images={images} placeWiki={placeWiki} onPlace={onPlace} big />
                    </CommandGroup>
                  )}
                  {restPeople.length > 0 && (
                    <CommandGroup heading="People">
                      {restPeople.map(({ person: p, works }) => (
                        <ItemMenu key={p.name} item={{ kind: "person", id: p.name }} title={p.name}>
                        <CommandItem value={`p:${p.name}`} onSelect={() => onPerson(p.name)}>
                          <Portrait entry={p.wiki ? images?.[p.wiki] : undefined} name={p.name} group={p.group} size={32} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{p.name}</span>
                            <span className="block truncate text-[0.8125rem] text-muted-foreground">{[p.ethnicity, lifespan(p)].filter(Boolean).join(" · ")}</span>
                          </span>
                          <span className="shrink-0 text-[0.8125rem] text-muted-foreground tabular">{works.length}</span>
                        </CommandItem>
                        </ItemMenu>
                      ))}
                    </CommandGroup>
                  )}
                  {restPlaces.length > 0 && (
                    <CommandGroup heading="Places">
                      {restPlaces.map((p) => (
                        <PlaceRow key={p.id} place={p} images={images} placeWiki={placeWiki} onPlace={onPlace} />
                      ))}
                    </CommandGroup>
                  )}
                  {!q && thisYear.week.length > 0 && (
                    <CommandGroup heading="This week in history">
                      {thisYear.week.map(({ inv }) => (
                        <InvRow key={inv.id} inv={inv} images={images} onSelect={onSelect} right={shortDate(inv.date!)} />
                      ))}
                    </CommandGroup>
                  )}
                  {!q && thisYear.picks.length > 0 && (
                    <CommandGroup heading={`This year in history · ${thisYear.year}`}>
                      {thisYear.picks.map(({ years, inv }) => (
                        <InvRow key={inv.id} inv={inv} images={images} onSelect={onSelect} right={`${years} years ago`} />
                      ))}
                    </CommandGroup>
                  )}
                  {restInv.length > 0 && (
                    <CommandGroup heading={q ? "Innovations" : "Most recent"}>
                      {restInv.map((inv) => (
                        <InvRow key={inv.id} inv={inv} images={images} onSelect={onSelect} />
                      ))}
                    </CommandGroup>
                  )}
                </>
              );
            })()}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function PlaceRow({ place, images, placeWiki, onPlace, big }: { place: PlaceInfo; images: Images | null; placeWiki: PlaceWiki | null; onPlace: (id: string) => void; big?: boolean }) {
  const wiki = placeWiki?.[place.id];
  const img = wiki ? images?.[wiki] : undefined;
  const size = big ? 48 : 32;
  const bits = [
    place.name === place.country ? null : place.country,
    place.works.length ? `${fmtInt(place.works.length)} ${place.works.length === 1 ? "innovation" : "innovations"}` : null,
    place.born.length ? `${fmtInt(place.born.length)} born here` : null,
  ].filter(Boolean);
  return (
    <ItemMenu item={{ kind: "place", id: place.id }} title={place.name}>
    <CommandItem value={`pl:${place.id}`} onSelect={() => onPlace(place.id)} className={big ? "py-3" : undefined}>
      <span className="grid shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--fill)]" style={{ width: size, height: size }}>
        {img && isPhoto(img) ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnail
          <img src={imageUrl(img, size)} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          <MapPin className="size-4 text-[var(--accent)]" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className={big ? "block truncate text-[1rem] font-semibold" : "block truncate font-medium"}>{place.name}</span>
        <span className="block truncate text-[0.8125rem] text-muted-foreground">Place · {bits.join(" · ")}</span>
      </span>
      {big && <ChevronRight className="size-4 text-muted-foreground" />}
    </CommandItem>
    </ItemMenu>
  );
}

function InvRow({ inv, images, onSelect, right }: { inv: Innovation; images: Images | null; onSelect: (id: string) => void; right?: string }) {
  const Icon = CATEGORY_BY_ID[inv.category]?.icon;
  const img = inv.wiki ? images?.[inv.wiki] : undefined;
  return (
    <ItemMenu item={{ kind: "inv", id: inv.id }} title={inv.title}>
    <CommandItem value={`i:${inv.id}`} onSelect={() => onSelect(inv.id)}>
      {/* the article's picture, as Spotlight shows a thumbnail; the field's symbol when there is none */}
      <span className={cn("grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg", img && !isPhoto(img) ? "bg-white shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.1)]" : "bg-[var(--fill)]")}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnail
          <img src={imageUrl(img, 72)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.hidden = true)} className={isPhoto(img) ? "size-full object-cover" : "size-full object-contain p-1"} />
        ) : (
          Icon && <Icon className="size-4 text-muted-foreground" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 truncate font-medium">
          <span className="truncate">{inv.title}</span>
          {inv.awards?.length ? <Award className="size-3.5 shrink-0 text-gold" aria-label="Prize-winning" /> : null}
        </span>
        <span className="flex items-center gap-1.5 truncate text-[0.8125rem] text-muted-foreground">
          <span className="flex shrink-0 -space-x-0.5">
            {inv.people.slice(0, 3).map((p, i) => (
              <span key={i} className="size-2 rounded-full" style={{ background: `var(--g-${p.group})` }} />
            ))}
          </span>
          <span className="truncate">{inv.people.map((p) => p.name).join(", ")} · {inv.people.map((p) => p.ethnicity).filter((v, i, a) => a.indexOf(v) === i).join(", ")}</span>
        </span>
      </span>
      <span className="shrink-0 text-[0.8125rem] text-muted-foreground tabular">{right ?? yearCell(inv.year)}</span>
    </CommandItem>
    </ItemMenu>
  );
}
