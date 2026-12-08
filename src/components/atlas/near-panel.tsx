"use client";
import { useState } from "react";
import { Award as AwardIcon, ChevronRight, LoaderCircle, MapPin, Navigation, NavigationOff, X } from "lucide-react";
import type { AtlasData } from "@/lib/data";
import type { PlaceInfo } from "@/lib/places";
import { fmtKm, type Nearby } from "@/lib/nearby";
import { cn, fmtInt, fmtYearShort } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CardBar, useCollapse, type Back } from "./place-panel";
import { Portrait } from "./media";
import { ItemMenu } from "./item-menu";

/** Where finding the visitor's location has got to. */
export type LocateState = "idle" | "locating" | "denied" | "unavailable";

export type NearProps = {
  near: Nearby | null;
  state: LocateState;
  data: AtlasData;
  isMobile: boolean;
  back: Back;
  onClose: () => void;
  onRetry: () => void;
  onSelect: (id: string) => void;
  onPerson: (name: string) => void;
  onPlace: (id: string) => void;
};

const SHOW = 6;

/**
 * A place's mark in the list. Deliberately not its photo: fetching the pictures of the places around you would tell
 * the picture server roughly where you are. The card loads nothing that depends on your location.
 */
function PlaceThumb({ p }: { p: PlaceInfo }) {
  return (
    <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--fill)]">
      <MapPin className="size-[18px] text-[var(--accent)]" aria-hidden />
      {p.works.some((w) => w.awards?.length) && (
        <AwardIcon className="absolute -right-1 -bottom-1 size-4 rounded-full bg-[var(--sheet)] p-0.5 text-gold" aria-label="Prize-winning work here" />
      )}
    </span>
  );
}

/** "Near you": the places closest to the visitor, what happened there, and who was born nearby. */
export function NearBody({ near, state, data, isMobile, back, onClose, onRetry, onSelect, onPerson, onPlace }: NearProps) {
  const [allPlaces, setAllPlaces] = useState(false);
  const [allWorks, setAllWorks] = useState(false);
  const [allBorn, setAllBorn] = useState(false);
  const [compact, onScroll] = useCollapse(90);

  const header = (
    <CardBar back={back} title="Near you" compact={compact} isMobile={isMobile}>
      <Button variant="glass" size="icon-sm" onClick={onClose} aria-label="Close">
        <X className="size-4" />
      </Button>
    </CardBar>
  );

  const closest = near?.places[0];
  const far = !!near && !!closest && closest.km > near.radius;
  const sub =
    state === "locating" ? "Finding your location…"
    : state === "denied" ? "Location is off"
    : state === "unavailable" ? "Couldn’t find your location"
    : !near || !closest ? "Nothing in the atlas nearby"
    : far ? `Nothing within ${fmtInt(near.radius)} km of you`
    : `Within ${fmtInt(near.radius)} km of you`;

  const stat = (label: string, value: string) => (
    <div className="min-w-0 flex-1 px-3 first:pl-0 last:pr-0">
      <div className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className="mt-0.5 text-[1rem] leading-tight font-semibold tabular">{value}</div>
    </div>
  );
  const h3 = "mt-8 mb-1 text-[1.1875rem] font-semibold tracking-[-0.02em]";
  const more = "mt-1 text-[0.875rem] font-medium text-[var(--accent)] hover:underline";
  const ok = state === "idle" && near;
  const off = state === "denied" || state === "unavailable";

  return (
    <div className={cn("relative", !isMobile && "flex min-h-0 flex-1 flex-col")}>
      {header}
      <div onScroll={isMobile ? undefined : onScroll} className={cn(!isMobile && "thin-scroll flex-1 overflow-y-auto overscroll-contain pb-6")}>
        <div className={cn("flex items-end gap-4 px-5", isMobile ? "pt-2" : "pt-16")}>
          <span className={cn("grid size-16 shrink-0 place-items-center rounded-2xl", off ? "bg-[var(--fill-strong)] text-muted-foreground" : "bg-[var(--accent)] text-white")}>
            {state === "locating" ? <LoaderCircle className="size-7 animate-spin" aria-hidden />
              : off ? <NavigationOff className="size-7" aria-hidden />
              : <Navigation className="size-7 fill-current" aria-hidden />}
          </span>
          <div className="min-w-0 pb-0.5">
            <h2 className="font-display text-[1.875rem] leading-[1.05] font-bold tracking-[-0.025em]">Near you</h2>
            <p className="mt-1 text-[0.875rem] leading-snug text-muted-foreground" aria-live="polite">{sub}</p>
          </div>
        </div>

        <div className="px-5">
          {off && (
            <div className="mt-6 rounded-2xl bg-[var(--fill)] p-4 text-[0.875rem] leading-relaxed">
              <p>
                {state === "denied"
                  ? "To see what was invented and discovered near you, allow this site to use your location in your browser’s settings, then try again."
                  : "Your browser couldn’t share a location just now. Check that Location Services are on, then try again."}
              </p>
              <Button onClick={onRetry} className="mt-3 h-9 px-4">Try again</Button>
              <p className="mt-3 text-[0.8125rem] text-muted-foreground">Or search for a city to open its page.</p>
            </div>
          )}

          {ok && (
            <>
              {!far && (
                <div className="mt-4 flex divide-x divide-[var(--hairline)] border-y border-[var(--hairline)] py-3">
                  {stat("Innovations", fmtInt(near.works.length))}
                  {stat("Places", fmtInt(near.places.length))}
                  {stat("Born nearby", fmtInt(near.born.length))}
                </div>
              )}

              <h3 className={h3}>{far ? "Closest places" : "Places"}</h3>
              <ul className="-mx-2">
                {(allPlaces ? near.places : near.places.slice(0, SHOW)).map(({ p, km }) => (
                  <li key={p.id}>
                    <ItemMenu item={{ kind: "place", id: p.id }} title={p.name}>
                      <button onClick={() => onPlace(p.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[var(--fill)]">
                        <PlaceThumb p={p} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.9375rem] font-medium">{p.name}</span>
                          <span className="block truncate text-[0.8125rem] text-muted-foreground tabular">
                            {fmtKm(km)} · {fmtInt(p.works.length)} {p.works.length === 1 ? "innovation" : "innovations"}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                      </button>
                    </ItemMenu>
                  </li>
                ))}
              </ul>
              {near.places.length > SHOW && (
                <button onClick={() => setAllPlaces((v) => !v)} className={more}>
                  {allPlaces ? "Show fewer" : `Show all ${fmtInt(near.places.length)}`}
                </button>
              )}

              {!far && near.works.length > 0 && (
                <>
                  <h3 className={h3}>
                    What happened here <span className="font-normal text-muted-foreground tabular">{fmtInt(near.works.length)}</span>
                  </h3>
                  <ul className="-mx-2">
                    {(allWorks ? near.works : near.works.slice(0, SHOW)).map((w) => (
                      <li key={w.id} className="border-t border-[var(--hairline)] first:border-t-0">
                        <ItemMenu item={{ kind: "inv", id: w.id }} title={w.title}>
                          <button onClick={() => onSelect(w.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-[var(--fill)]">
                            <span className="w-14 shrink-0 text-right text-[0.8125rem] text-muted-foreground tabular">{fmtYearShort(w.year)}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[0.9375rem] leading-snug font-medium">{w.title}</span>
                              <span className="block truncate text-[0.8125rem] text-muted-foreground">{data.places.of(w.location)?.name ?? w.location.place}</span>
                            </span>
                            {w.awards?.length ? <AwardIcon className="size-3.5 shrink-0 text-muted-foreground" aria-label="Prize-winning" /> : null}
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                          </button>
                        </ItemMenu>
                      </li>
                    ))}
                  </ul>
                  {near.works.length > SHOW && (
                    <button onClick={() => setAllWorks((v) => !v)} className={more}>
                      {allWorks ? "Show fewer" : `Show all ${fmtInt(near.works.length)}`}
                    </button>
                  )}
                </>
              )}

              {!far && near.born.length > 0 && (
                <>
                  <h3 className={h3}>
                    Born nearby <span className="font-normal text-muted-foreground tabular">{fmtInt(near.born.length)}</span>
                  </h3>
                  <ul className="-mx-2">
                    {(allBorn ? near.born : near.born.slice(0, SHOW)).map(({ person: p, place, works }) => (
                      <li key={p.name}>
                        <ItemMenu item={{ kind: "person", id: p.name }} title={p.name}>
                          <button onClick={() => onPerson(p.name)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[var(--fill)]">
                            <Portrait name={p.name} group={p.group} size={36} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[0.9375rem] font-medium">{p.name}</span>
                              <span className="block truncate text-[0.8125rem] text-muted-foreground">
                                {place.name.split(",")[0]}
                                {works[0] ? ` · ${works[0].title}` : ""}
                              </span>
                            </span>
                            <span className="shrink-0 text-[0.8125rem] text-muted-foreground tabular">{p.born != null ? fmtYearShort(p.born) : ""}</span>
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
                          </button>
                        </ItemMenu>
                      </li>
                    ))}
                  </ul>
                  {near.born.length > SHOW && (
                    <button onClick={() => setAllBorn((v) => !v)} className={more}>
                      {allBorn ? "Show fewer" : `Show all ${fmtInt(near.born.length)}`}
                    </button>
                  )}
                </>
              )}
            </>
          )}

          <p className="mt-8 text-[0.75rem] leading-relaxed text-muted-foreground">
            Your location stays on this device. It’s used only to find the places closest to you, and it isn’t saved, sent anywhere or put in links you share.
          </p>
        </div>
      </div>
    </div>
  );
}
