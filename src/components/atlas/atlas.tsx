"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { fromTap, trackTaps } from "@/lib/origin";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { ItemMenuItems, MapMenuItems, MenuProvider, type MenuActions } from "./item-menu";
import { loadAtlas, type AtlasData } from "@/lib/data";
import type { Dot, Innovation, Mode } from "@/lib/types";
import type { PlaceInfo } from "@/lib/places";
import { TOUR_BY_ID, stopRef, type Tour } from "@/lib/tours";
import { createGuide, decodeGuide, encodeGuide, getLibrary, guideTour, sharedTour, useLibrary, type Guide, type ItemRef } from "@/lib/library";
import { AWARD_FILTERS, CATEGORIES, CATEGORY_BY_ID, GROUPS, type AwardFilterId, type CategoryId, type GroupId } from "@/lib/taxonomy";
import { MAX_YEAR, MIN_YEAR, tToYear, yearToT } from "@/lib/timescale";
import { awardMatches, cn, fmtInt, fmtYear } from "@/lib/utils";
import { useImages, usePlaceWiki, imageUrl, isPhoto, type ImageEntry } from "@/lib/images";
import { decodeHash, encodeState, type ViewState } from "@/lib/url-state";
import { usePalette } from "@/hooks/use-palette";
import { useMediaQuery } from "@/hooks/use-media-query";
import { MapCanvas, type HoverTarget, type Insets, type MapFocus, type MapHandle, type MapHit } from "./map-canvas";
import { TopBar } from "./top-bar";
import { LegendPanel } from "./legend-panel";
import { Timeline } from "./timeline";
import { DetailBody } from "./detail-panel";
import { PersonBody } from "./person-panel";
import { PlaceBody, type Back } from "./place-panel";
import { NearBody, type LocateState } from "./near-panel";
import { nearby, type LngLat, type Nearby } from "@/lib/nearby";
import { ListBody } from "./list-panel";
import { FLOAT_GAP, Sheet, detentHeight, type Detent } from "./sheet";
import { MobileHome, MapCapsule } from "./mobile-home";
import { HoverCard } from "./hover-card";
import { SearchDialog } from "./search-dialog";
import { AboutDialog } from "./about-dialog";
import { InsightsDialog } from "./insights-dialog";
import { IntroDialog, introSeen } from "./intro-dialog";
import { TourCard, TourGallery, TourSheetHeader, ToursCarousel, stopTitle, stopsOf } from "./tour";
import { useAnnounce } from "./announce";
import { MapControls } from "./map-controls";
import { ThisYearCarousel } from "./this-year";
import { GuideEditor } from "./library-ui";
import { LaunchFade, LoadingScreen } from "./loading-screen";
import { Hint } from "./hint";
import { TooltipProvider } from "@/components/ui/tooltip";

export type Stats = {
  innovations: number;
  people: number;
  perGroup: Record<GroupId, number>;
  totalInRange: number;
};

const ALL_GROUPS = GROUPS.map((g) => g.id) as GroupId[];
const ALL_CATS = CATEGORIES.map((c) => c.id) as CategoryId[];
const SIDEBAR_KEY = "innovation-atlas:sidebar";
/** Width of the time window while playing, as a share of the whole timeline. */
const PLAY_WINDOW = 0.06;
const PLAY_MS = 26000;

/** One card: an innovation, a person, a place or what's near you. Cards opened from another card can go back to it. */
type Card = { kind: "inv" | "person" | "place" | "near"; id: string };
/** reset: a fresh start (from the map, search or a tour); push: from another card, which Back returns to; keep: history. */
type Nav = "reset" | "push" | "keep";
const sameCard = (a: Card | null | undefined, b: Card | null | undefined) => !!a && !!b && a.kind === b.kind && a.id === b.id;

/** A person's page on the map: their dots lit, and the journey to each of their works. */
function personFocus(data: AtlasData, name: string): MapFocus {
  const works = data.byPerson.get(name) ?? [];
  const lit = new Set<number>();
  for (const d of data.dots) if (d.person.name === name && d.innovation.attribution !== "culture") lit.add(d.index);
  return { trips: works.map((inv) => ({ inv, people: inv.people.filter((p) => p.name === name) })), lit };
}

/** A place's page on the map: everyone who came to work there, and where the people born there went. */
/** Up to `n` of `works` (oldest first): prize-winners first, then evenly spaced through time. */
function pickFew(works: Innovation[], n: number): Innovation[] {
  if (works.length <= n) return works;
  const prized = works.filter((w) => w.awards?.length).slice(-Math.ceil(n / 2));
  const rest = works.filter((w) => !prized.includes(w));
  const k = n - prized.length;
  const spread = Array.from({ length: k }, (_, i) => rest[Math.round(((i + 0.5) * rest.length) / k - 0.5)]);
  return [...new Set([...prized, ...spread])].sort((a, b) => a.year - b.year);
}

function placeFocus(data: AtlasData, place: PlaceInfo): MapFocus {
  const here = new Set(place.works);
  const born = new Set(place.born.map((b) => b.person.name));
  // every work here ends at the place itself, so its labs and districts don't scatter the journeys
  const at = { lat: place.lat, lng: place.lng, place: place.name };
  // the map draws the journeys of a few works only, so a busy city doesn't wire up the whole world (every dot
  // stays lit, and the card lists everything): prize-winning work first, then a spread through the place's history
  const trips = pickFew(place.works, 10).map((inv) => ({ inv: { ...inv, location: { ...inv.location, ...at } }, people: inv.people }));
  const away = place.born.flatMap(({ person, works }) => works.filter((w) => !here.has(w)).map((w) => ({ inv: w, people: [person] })));
  trips.push(...pickFew(away.map((t) => t.inv), 4).map((inv) => away.find((t) => t.inv === inv)!));
  const lit = new Set<number>();
  for (const d of data.dots) if (here.has(d.innovation) || (born.has(d.person.name) && d.innovation.attribution !== "culture")) lit.add(d.index);
  const n = place.works.length, b = place.born.length;
  const sub = [n ? `${fmtInt(n)} ${n === 1 ? "innovation" : "innovations"}` : "", b ? `${fmtInt(b)} born here` : ""].filter(Boolean).join(" · ");
  return { trips, lit, anchor: { lng: place.lng, lat: place.lat, title: place.name, sub } };
}

/** Near you on the map: the closest places marked and named, every dot from them lit, the map fitted to you and them. */
function nearFocus(data: AtlasData, near: Nearby): MapFocus {
  const here = new Set(near.works);
  const born = new Set(near.born.map((b) => b.person.name));
  const lit = new Set<number>();
  for (const d of data.dots) if (here.has(d.innovation) || (born.has(d.person.name) && d.innovation.attribution !== "culture")) lit.add(d.index);
  // one marker per place, named with what happened there (no journeys: they would pull the map round the world)
  const trips = near.places.flatMap(({ p }) => p.works.map((inv) => ({ inv, people: [] })));
  const fit = [near.here, ...near.places.slice(0, 6).map(({ p }) => ({ lng: p.lng, lat: p.lat }))];
  // zoomed in past the usual region view, to the country round you
  return { trips, lit, fit, maxZoom: 12 };
}

/** The side panel on larger screens: one card on the right. It grows out of what opened it (a dot, a search
 * result, a tile) and shrinks back there when it closes; opened from the keyboard, it slides in. */
function SidePanel({ label, children }: { label: string; children: React.ReactNode }) {
  const reduced = useReducedMotion() ?? false;
  const [from] = useState(() => {
    const top = 88, edge = 16, w = 420;
    const h = window.innerHeight - top - edge;
    return fromTap({ cx: window.innerWidth - edge - w / 2, cy: top + h / 2, w, h }, reduced);
  });
  const hidden = from ? { ...from, opacity: 0 } : { x: 40, opacity: 0 };
  return (
    <motion.aside
      initial={hidden}
      animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
      exit={hidden}
      transition={{ type: "spring", stiffness: 330, damping: 32, mass: 0.9, opacity: { duration: from ? 0.16 : 0.25 } }}
      aria-label={label}
      className="glass-strong absolute top-[88px] right-4 bottom-4 z-30 flex w-[420px] flex-col overflow-hidden rounded-[28px]"
    >
      {children}
    </motion.aside>
  );
}

export function Atlas() {
  const [data, setData] = useState<AtlasData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bytes, setBytes] = useState(0);
  const palette = usePalette();
  // Three layouts, as in Maps: iPhone has one sheet across the bottom; iPad in portrait (or a narrow window) has the
  // same sheet floating as a card at the left; larger screens have the toolbar, sidebar and a card on the right.
  const isMobile = useMediaQuery("(max-width: 1023px)");
  const isPhone = useMediaQuery("(max-width: 720px)");
  const floating = isMobile && !isPhone;
  // below this width a card and the sidebar together leave too little map: the sidebar steps aside for the card
  const roomy = useMediaQuery("(min-width: 1200px)");
  const finePointer = useMediaQuery("(hover: hover) and (pointer: fine)");
  useEffect(trackTaps, []);
  // offline support for the site (public/sw.js); not in development, nor in the single-page artifact build
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    if (document.querySelector('meta[name="atlas:pages"]')?.getAttribute("content") !== "1") return;
    navigator.serviceWorker.register(new URL("sw.js", document.baseURI)).catch(() => {});
  }, []);

  const [mode, setMode] = useState<Mode>("heritage");
  const [range, setRange] = useState<[number, number]>([MIN_YEAR, MAX_YEAR]);
  const [groups, setGroups] = useState<Set<GroupId>>(() => new Set(ALL_GROUPS));
  const [cats, setCats] = useState<Set<CategoryId>>(() => new Set(ALL_CATS));
  const [award, setAward] = useState<AwardFilterId>("all");
  const [women, setWomen] = useState(false);
  const [emphasis, setEmphasis] = useState<GroupId | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  // Near you: whether its card is open, the visitor's location once found (kept in memory only), and the search for it
  const [nearOpen, setNearOpen] = useState(false);
  const [here, setHere] = useState<LngLat | null>(null);
  const [locating, setLocating] = useState<LocateState>("idle");
  /** Cards this one was opened from, newest last, for the back button. */
  const [trail, setTrail] = useState<Card[]>([]);
  const [tour, setTour] = useState<{ id: string; stop: number } | null>(null);
  // the tour plays by itself, stop after stop, as in Stories
  const [tourAuto, setTourAuto] = useState(false);
  const [panel, setPanel] = useState<"detail" | "list" | "person" | "place" | "near" | null>(null);
  const [hover, setHover] = useState<(HoverTarget & { x: number; y: number }) | null>(null);
  // the sidebar choice is remembered (the server render is the loading screen, so reading storage here is safe)
  const [sidebar, setSidebar] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) !== "0"; } catch { return true; }
  });
  const [detent, setDetent] = useState<Detent>("peek");
  const [peekH, setPeekH] = useState(300);
  const images = useImages();
  const placeWiki = usePlaceWiki();
  const [searchOpen, setSearchOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [toursOpen, setToursOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [journeys, setJourneys] = useState(false);
  const mapRef = useRef<MapHandle>(null);

  useEffect(() => {
    loadAtlas(setBytes).then(setData).catch((e) => setError(String(e?.message || e)));
  }, []);
  const toggleSidebar = useCallback(() => {
    setSidebar((v) => {
      try { localStorage.setItem(SIDEBAR_KEY, v ? "0" : "1"); } catch {}
      return !v;
    });
  }, []);

  const selected: Innovation | null = (selectedId && data?.byId.get(selectedId)) || null;
  const placeInfo: PlaceInfo | null = (place && data?.places.byId.get(place)) || null;
  const current: Card | null = useMemo(
    () => (selectedId ? { kind: "inv", id: selectedId } : person ? { kind: "person", id: person } : place ? { kind: "place", id: place } : nearOpen ? { kind: "near", id: "here" } : null),
    [selectedId, person, place, nearOpen],
  );
  const near = useMemo(() => (data && here ? nearby(data.places, here) : null), [data, here]);

  // ---- filtering ---------------------------------------------------------------------------
  const awardFamilies = AWARD_FILTERS.find((a) => a.id === award)?.match ?? null;
  const inFilter = useCallback(
    (inv: Innovation) => inv.year >= range[0] && inv.year <= range[1] && cats.has(inv.category) && awardMatches(inv, awardFamilies),
    [range, cats, awardFamilies],
  );

  // innovations carrying each kind of prize (whole dataset), shown in the awards filter
  const inFilterNoTime = useCallback((inv: Innovation) => cats.has(inv.category) && awardMatches(inv, awardFamilies), [cats, awardFamilies]);

  const awardCounts = useMemo(() => {
    const out = Object.fromEntries(AWARD_FILTERS.map((a) => [a.id, 0])) as Record<AwardFilterId, number>;
    for (const inv of data?.innovations ?? []) for (const a of AWARD_FILTERS) if (awardMatches(inv, a.match)) out[a.id]++;
    return out;
  }, [data]);

  const visible = useMemo(() => {
    if (!data) return new Uint8Array(0);
    const v = new Uint8Array(data.dots.length);
    for (const d of data.dots) v[d.index] = inFilter(d.innovation) && groups.has(d.group) && (!women || d.person.woman) ? 1 : 0;
    return v;
  }, [data, inFilter, groups, women]);

  // the same without the women filter, so Insights can compare women with everyone
  const visibleAll = useMemo(() => {
    if (!data || !women) return visible;
    const v = new Uint8Array(data.dots.length);
    for (const d of data.dots) v[d.index] = inFilter(d.innovation) && groups.has(d.group) ? 1 : 0;
    return v;
  }, [data, inFilter, groups, women, visible]);

  // the timeline histogram applies every filter except time
  const dotMatch = useCallback((d: Dot) => groups.has(d.group) && (!women || !!d.person.woman) && inFilterNoTime(d.innovation), [groups, women, inFilterNoTime]);
  const womenCount = useMemo(() => new Set(data?.dots.filter((d) => d.person.woman).map((d) => d.person.name)).size, [data]);

  const stats: Stats = useMemo(() => {
    const perGroup = Object.fromEntries(ALL_GROUPS.map((g) => [g, 0])) as Record<GroupId, number>;
    let people = 0, totalInRange = 0;
    const invs = new Set<string>();
    if (data) {
      for (const d of data.dots) {
        if (!inFilter(d.innovation) || (women && !d.person.woman)) continue;
        perGroup[d.group]++;
        totalInRange++;
        if (groups.has(d.group)) {
          people++;
          invs.add(d.innovation.id);
        }
      }
    }
    return { innovations: invs.size, people, perGroup, totalInRange };
  }, [data, inFilter, groups, women]);

  const visibleInnovations = useMemo(() => {
    if (!data) return [] as Innovation[];
    return data.innovations.filter((inv) => inFilter(inv) && inv.people.some((p) => groups.has(p.group) && (!women || p.woman)));
  }, [data, inFilter, groups, women]);

  // ---- cards: innovations, people and places -------------------------------------------------
  const navTrail = useCallback((nav: Nav, from: Card | null, to: Card) => {
    if (nav === "push") { if (from && !sameCard(from, to)) setTrail((t) => [...t, from]); }
    else if (nav === "reset") setTrail([]);
  }, []);

  const select = useCallback(
    (id: string | null, opts: { fly?: boolean; ensureVisible?: boolean; nav?: Nav } = {}) => {
      setHover(null);
      if (!id || !data) {
        setSelectedId(null);
        setPerson(null);
        setPlace(null);
        setNearOpen(false);
        setTrail([]);
        setPanel((p) => (p === "list" ? p : null));
        setDetent("peek");
        return;
      }
      const inv = data.byId.get(id);
      if (!inv) return;
      navTrail(opts.nav ?? "reset", current, { kind: "inv", id });
      setSelectedId(id);
      setPerson(null);
      setPlace(null);
      setNearOpen(false);
      if (opts.ensureVisible) {
        if (inv.year < range[0] || inv.year > range[1]) setRange([MIN_YEAR, MAX_YEAR]);
        if (!cats.has(inv.category)) setCats(new Set(ALL_CATS));
        if (!awardMatches(inv, awardFamilies)) setAward("all");
        if (!inv.people.some((p) => groups.has(p.group))) setGroups(new Set(ALL_GROUPS));
        if (women && !inv.people.some((p) => p.woman)) setWomen(false);
      }
      setPanel("detail");
      setDetent((d) => (d === "full" ? d : "half"));
      if (opts.fly) requestAnimationFrame(() => mapRef.current?.flyToInnovation(inv));
    },
    [data, current, navTrail, range, cats, groups, awardFamilies, women],
  );

  // a person's page: their life and every work, with all their dots lit on the map
  const openPerson = useCallback(
    (name: string, opts: { fly?: boolean; nav?: Nav } = {}) => {
      if (!data) return;
      const works = data.byPerson.get(name);
      if (!works) return;
      navTrail(opts.nav ?? "reset", current, { kind: "person", id: name });
      setPerson(name);
      setSelectedId(null);
      setPlace(null);
      setNearOpen(false);
      setHover(null);
      setPanel("person");
      setDetent((d) => (d === "full" ? d : "half"));
      // their dots must be visible: widen any filter that hides them
      if (works.some((w) => w.year < range[0] || w.year > range[1])) setRange([MIN_YEAR, MAX_YEAR]);
      if (works.some((w) => !cats.has(w.category))) setCats(new Set(ALL_CATS));
      if (works.some((w) => !awardMatches(w, awardFamilies))) setAward("all");
      const g = works[0].people.find((p) => p.name === name)?.group;
      if (g && !groups.has(g)) setGroups(new Set(ALL_GROUPS));
      if (women && !works[0].people.find((p) => p.name === name)?.woman) setWomen(false);
      if (opts.fly !== false) requestAnimationFrame(() => mapRef.current?.flyToFocus(personFocus(data, name)));
    },
    [data, current, navTrail, range, cats, groups, awardFamilies, women],
  );

  // a place's page: what happened there, who came there and from where, who was born there
  const openPlace = useCallback(
    (id: string, opts: { fly?: boolean; nav?: Nav } = {}) => {
      if (!data) return;
      const info = data.places.byId.get(id);
      if (!info) return;
      navTrail(opts.nav ?? "reset", current, { kind: "place", id });
      setPlace(id);
      setSelectedId(null);
      setPerson(null);
      setNearOpen(false);
      setHover(null);
      setPanel("place");
      setDetent((d) => (d === "full" ? d : "half"));
      // the filters stay as they are, unless they hide everything that happened here
      if (info.works.length && !info.works.some(inFilter)) {
        setRange([MIN_YEAR, MAX_YEAR]);
        setCats(new Set(ALL_CATS));
        setAward("all");
      }
      if (opts.fly !== false) requestAnimationFrame(() => mapRef.current?.flyToFocus(placeFocus(data, info)));
    },
    [data, current, navTrail, inFilter],
  );

  // Near you: asks the browser where the visitor is (it asks them first), once per visit
  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) { setLocating("unavailable"); return; }
    setLocating("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocating("idle"); },
      (err) => setLocating(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  }, []);
  const openNear = useCallback(
    (opts: { nav?: Nav } = {}) => {
      // already open: the button re-centres the map, as Maps' location button does
      if (nearOpen && here && data) { mapRef.current?.flyToFocus(nearFocus(data, nearby(data.places, here))); return; }
      navTrail(opts.nav ?? "reset", current, { kind: "near", id: "here" });
      setNearOpen(true);
      setSelectedId(null);
      setPerson(null);
      setPlace(null);
      setHover(null);
      setPanel("near");
      setDetent((d) => (d === "full" ? d : "half"));
      if (!here && locating !== "locating") locate();
    },
    [data, current, navTrail, nearOpen, here, locating, locate],
  );
  // the location arrives a moment after the card opens: then the map flies to it
  const nearShown = nearOpen && !!near;
  useEffect(() => {
    if (nearShown && data && near) mapRef.current?.flyToFocus(nearFocus(data, near));
  }, [nearShown, near]); // eslint-disable-line react-hooks/exhaustive-deps

  const closeAll = useCallback(() => {
    setSelectedId(null);
    setPerson(null);
    setPlace(null);
    setNearOpen(false);
    setTrail([]);
    setPanel(null);
    setDetent("peek");
  }, []);

  // ---- tours ---------------------------------------------------------------------------------
  // a tour is one of ours, one of yours, or one from someone's link
  const library = useLibrary();
  const [shared, setShared] = useState<{ code: string; tour: Tour } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  // what a right-click or long-press on the map landed on
  const [mapHit, setMapHit] = useState<MapHit>(null);
  const findTour = (id: string): Tour | undefined => {
    if (id === "shared") return shared?.tour;
    const g = library.guides.find((x) => x.id === id);
    return TOUR_BY_ID.get(id) ?? (g ? guideTour(g) : undefined);
  };
  const tourDef: Tour | null = (tour && findTour(tour.id)) || null;
  const mineTours = useMemo(() => library.guides.filter((g) => g.stops.length).map(guideTour), [library]);
  const tourStops = useMemo(() => (tourDef && data ? stopsOf(tourDef, data) : []), [tourDef, data]);
  // VoiceOver hears what opened, since a card appearing beside the map moves no focus: the name, or the tour stop
  const { say } = useAnnounce();
  const spoken = useMemo(() => {
    if (!data) return "";
    if (tourDef && tour && tourStops[tour.stop]) {
      return `${tourDef.title}, stop ${tour.stop + 1} of ${tourStops.length}: ${stopTitle(tourStops[tour.stop], data).title}`;
    }
    if (panel === "place" && place) return data.places.byId.get(place)?.name ?? "";
    if (panel === "person" && person) return person;
    if (panel === "detail" && selectedId) return data.byId.get(selectedId)?.title ?? "";
    if (panel === "near" && nearOpen) return "Near you";
    return "";
  }, [data, tourDef, tour, tourStops, panel, place, person, selectedId, nearOpen]);
  useEffect(() => {
    if (spoken) say(spoken);
  }, [spoken, say]);
  const goStop = useCallback(
    (t: Tour, i: number) => {
      if (!data) return;
      const stops = stopsOf(t, data);
      const at = Math.max(0, Math.min(stops.length - 1, i));
      const s = stops[at];
      if (!s) return;
      setPlaying(false);
      setToursOpen(false);
      setTour({ id: t.id, stop: at });
      const r = stopRef(s);
      if (r.kind === "inv") select(r.id, { fly: true, ensureVisible: true });
      else if (r.kind === "person") openPerson(r.id);
      else openPlace(r.id, { fly: true });
    },
    [data, select, openPerson, openPlace],
  );
  const endTour = useCallback(() => {
    setTour(null);
    setTourAuto(false);
  }, []);
  // a tour of yours can lose stops while it plays: stay on the last one left
  const tourAt = Math.min(tour?.stop ?? 0, Math.max(0, tourStops.length - 1));
  const stopCard: Card | null = tour && tourStops[tourAt] ? stopRef(tourStops[tourAt]) : null;

  // ---- the view lives in the URL hash, so it can be shared or bookmarked ----------------------
  // Opening a card or a tour stop adds a history entry, so Back returns to the one before, as in any app (the
  // back button on a card is the same Back); filter and time changes replace the current entry.
  const viewState: ViewState = useMemo(
    () => ({ mode, range, cats: [...cats], groups: [...groups], award, women, id: selectedId, person, place, tour: tour?.id ?? null, stop: tour?.stop ?? 0, guide: tour?.id === "shared" ? shared?.code ?? null : null, near: nearOpen }),
    [mode, range, cats, groups, award, women, selectedId, person, place, tour, shared, nearOpen],
  );
  const pageUrl = () => location.href.split("#")[0];
  // share pages (/i/…, /at/…, /tour/…) give links their own preview; the single-file build has none
  const hasPages = () => document.querySelector('meta[name="atlas:pages"]')?.getAttribute("content") === "1";
  // what a shared link leaves out: whatever is open (and Near you never travels in a link)
  const bare = { id: null, person: null, place: null, tour: null, stop: 0, guide: null, near: false };
  const shareView = useCallback(() => {
    const h = encodeState({ ...viewState, ...bare });
    return pageUrl() + (h ? "#" + h : "");
  }, [viewState]); // eslint-disable-line react-hooks/exhaustive-deps
  const shareInnovation = useCallback(() => {
    if (!selectedId) return shareView();
    // a page per innovation gives a proper preview in Messages, Slack and the like (not in the single-file build)
    if (hasPages()) return new URL(`i/${encodeURIComponent(selectedId)}`, pageUrl()).toString();
    return pageUrl() + "#" + encodeState({ ...viewState, ...bare, id: selectedId });
  }, [selectedId, viewState, shareView]); // eslint-disable-line react-hooks/exhaustive-deps
  const sharePerson = useCallback(() => pageUrl() + "#" + encodeState({ ...viewState, ...bare, person }), [viewState, person]); // eslint-disable-line react-hooks/exhaustive-deps
  const sharePlace = useCallback(() => {
    if (place && placeInfo?.works.length && hasPages()) return new URL(`at/${encodeURIComponent(place)}`, pageUrl()).toString();
    return pageUrl() + "#" + encodeState({ ...viewState, ...bare, place });
  }, [viewState, place, placeInfo]); // eslint-disable-line react-hooks/exhaustive-deps
  // a tour is shared from its start
  // a tour of yours (or one from a link) travels whole in the link
  const shareGuide = useCallback((g: Pick<Guide, "title" | "blurb" | "stops">) => pageUrl() + "#" + encodeState({ ...viewState, ...bare, tour: "shared", guide: encodeGuide(g) }), [viewState]); // eslint-disable-line react-hooks/exhaustive-deps
  const shareTour = useCallback(() => {
    if (!tour) return shareView();
    if (tour.id === "shared" && shared) return pageUrl() + "#" + encodeState({ ...viewState, ...bare, tour: "shared", guide: shared.code });
    const g = library.guides.find((x) => x.id === tour.id);
    if (g) return shareGuide(g);
    if (hasPages()) return new URL(`tour/${encodeURIComponent(tour.id)}`, pageUrl()).toString();
    return pageUrl() + "#" + encodeState({ ...viewState, ...bare, tour: tour.id, stop: 0 });
  }, [viewState, tour, shareView, shared, library, shareGuide]); // eslint-disable-line react-hooks/exhaustive-deps

  const openKey = (s: { id?: string | null; person?: string | null; place?: string | null; tour?: string | null; stop?: number; near?: boolean }) =>
    `${s.id ?? ""}|${s.person ?? ""}|${s.place ?? ""}|${s.tour ? `${s.tour}:${s.stop ?? 0}` : ""}${s.near ? "|near" : ""}`;
  const hydrated = useRef(false);
  const lastOpen = useRef("|||");
  const latest = useRef({ select, openPerson, openPlace, openNear, closeAll, goStop });
  useEffect(() => { latest.current = { select, openPerson, openPlace, openNear, closeAll, goStop }; });
  useEffect(() => {
    if (!data) return;
    const apply = (full: boolean) => {
      const s = decodeHash(location.hash);
      const legacy = !!s.id && Object.keys(s).length === 1; // an old #id link: make sure it can be seen
      // Back and Forward restore the whole view; the first load only sets what the link names
      if (full || s.mode) setMode(s.mode ?? "heritage");
      if (full || s.range) setRange(s.range ?? [MIN_YEAR, MAX_YEAR]);
      if (full || s.cats) setCats(new Set(s.cats ?? ALL_CATS));
      if (full || s.groups) setGroups(new Set(s.groups ?? ALL_GROUPS));
      if (full || s.award) setAward(s.award ?? "all");
      if (full || s.women !== undefined) setWomen(!!s.women);
      lastOpen.current = openKey(s);
      // a tour from a link plays from the link; one of yours from this device
      const fromLink = s.guide ? sharedTour(s.guide) : null;
      if (fromLink) setShared({ code: s.guide!, tour: fromLink });
      const mine = s.tour ? getLibrary().guides.find((g) => g.id === s.tour) : undefined;
      const t = fromLink ?? (s.tour ? TOUR_BY_ID.get(s.tour) ?? (mine ? guideTour(mine) : undefined) : undefined);
      if (full || t) setTour(t ? { id: t.id, stop: s.stop ?? 0 } : null);
      let card: Card | null = null;
      if (s.person && data.byPerson.has(s.person)) card = { kind: "person", id: s.person };
      else if (s.place && data.places.byId.has(s.place)) card = { kind: "place", id: s.place };
      else if (s.id && data.byId.has(s.id)) card = { kind: "inv", id: s.id };
      else if (s.near) card = { kind: "near", id: "here" };
      const L = latest.current;
      if (card?.kind === "person") L.openPerson(card.id, { nav: "keep" });
      else if (card?.kind === "place") L.openPlace(card.id, { nav: "keep" });
      else if (card?.kind === "near") L.openNear({ nav: "keep" });
      else if (card) L.select(card.id, { fly: true, ensureVisible: legacy, nav: "keep" });
      else if (t) L.goStop(t, s.stop ?? 0); // a link to a tour opens its stop
      else if (full) L.closeAll();
      // going back to the card this one was opened from takes it off the trail
      setTrail((tr) => (card && sameCard(tr[tr.length - 1], card) ? tr.slice(0, -1) : []));
      return Object.keys(s).length > 0;
    };
    const hadState = apply(false);
    hydrated.current = true;
    // first visit (and not arriving on a shared link): welcome, once the map has drawn
    const intro = !hadState && !introSeen() ? setTimeout(() => setIntroOpen(true), 500) : undefined;
    const onPop = () => apply(true);
    window.addEventListener("popstate", onPop);
    return () => { clearTimeout(intro); window.removeEventListener("popstate", onPop); };
  }, [data]);
  useEffect(() => {
    if (!hydrated.current) return;
    const open = openKey(viewState);
    const write = () => {
      const h = encodeState(viewState);
      const url = h ? "#" + h : location.pathname + location.search;
      try {
        if (open !== lastOpen.current && (selectedId || person || place || tour || nearOpen)) history.pushState(null, "", url);
        else history.replaceState(null, "", url);
      } catch {}
      lastOpen.current = open;
    };
    if (open !== lastOpen.current) { write(); return; }
    const t = setTimeout(write, 350);
    return () => clearTimeout(t);
  }, [viewState, selectedId, person, place, tour, nearOpen]);

  // the card's back button: the browser's Back, which also restores that card's view
  const titleOf = (c: Card) =>
    c.kind === "inv" ? data?.byId.get(c.id)?.title ?? "Back" : c.kind === "place" ? data?.places.byId.get(c.id)?.name ?? "Back" : c.kind === "near" ? "Near you" : c.id;
  const back: Back = trail.length ? { label: titleOf(trail[trail.length - 1]), onBack: () => history.back() } : null;

  // step through visible innovations chronologically
  const step = useCallback(
    (dir: 1 | -1) => {
      if (!selected || !visibleInnovations.length) return;
      const idx = visibleInnovations.findIndex((i) => i.id === selected.id);
      const next = visibleInnovations[(idx + dir + visibleInnovations.length) % visibleInnovations.length];
      if (next) select(next.id, { fly: true });
    },
    [selected, visibleInnovations, select],
  );

  // jump to a random innovation in the current view
  const surprise = useCallback(() => {
    const pool = visibleInnovations.filter((i) => i.id !== selectedId);
    if (!pool.length) return;
    select(pool[Math.floor(Math.random() * pool.length)].id, { fly: true });
  }, [visibleInnovations, selectedId, select]);

  // keyboard shortcuts
  const sidebarKey = useRef<() => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
        return;
      }
      if (e.ctrlKey && e.metaKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        sidebarKey.current();
        return;
      }
      // a control that used the key itself (a segmented control's arrows, a slider's) keeps it
      if (e.defaultPrevented) return;
      if (typing || searchOpen || aboutOpen || insightsOpen || introOpen || toursOpen || editing) return;
      if (e.key === "/") { e.preventDefault(); setSearchOpen(true); }
      else if (e.key === "Escape") { if (current) closeAll(); else if (tour) endTour(); else if (panel) setPanel(null); else if (playing) setPlaying(false); }
      else if (tourDef && e.key === " " && !(e.target as HTMLElement)?.closest?.("button, a")) { e.preventDefault(); setTourAuto((a) => !a); }
      else if (tourDef && (e.key === "ArrowRight" || e.key === "ArrowLeft")) goStop(tourDef, tour!.stop + (e.key === "ArrowRight" ? 1 : -1));
      else if (e.key === "ArrowRight" && selectedId) step(1);
      else if (e.key === "ArrowLeft" && selectedId) step(-1);
      else if (e.key === "1") setMode("heritage");
      else if (e.key === "2") setMode("birthplace");
      else if (e.key === "3") setMode("location");
      else if (e.key.toLowerCase() === "j") setJourneys((j) => !j);
      else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) surprise();
      else if (e.key.toLowerCase() === "i" && !e.metaKey && !e.ctrlKey) setInsightsOpen(true);
      else if (e.key.toLowerCase() === "t" && !e.metaKey && !e.ctrlKey) setToursOpen(true);
      else if (e.key.toLowerCase() === "l" && !e.metaKey && !e.ctrlKey) openNear();
      else if (e.key === "?") setAboutOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen, aboutOpen, insightsOpen, introOpen, toursOpen, editing, current, selectedId, tour, tourDef, panel, playing, step, surprise, closeAll, endTour, goStop, openNear]);

  // ---- play through time ---------------------------------------------------------------------
  const rangeRef = useRef(range);
  useEffect(() => { rangeRef.current = range; }, [range]);
  useEffect(() => {
    if (!playing) return;
    // a window of time travels from the start (or from where the window is now) to the present,
    // so the map shows one period at a time
    let raf = 0, last = 0;
    const a0 = yearToT(rangeRef.current[0]), b0 = yearToT(rangeRef.current[1]);
    const custom = b0 - a0 >= 0.01 && b0 - a0 <= 0.5;
    const w = custom ? b0 - a0 : PLAY_WINDOW;
    let t = custom && b0 < 0.999 ? b0 : w;
    const tick = (now: number) => {
      const dt = last ? now - last : 16;
      last = now;
      t = Math.min(1, t + dt / PLAY_MS);
      setRange([tToYear(Math.max(0, t - w)), tToYear(t)]);
      if (t >= 1) { setPlaying(false); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // ---- layout ------------------------------------------------------------------------------
  const touring = !!tourDef && tourStops.length > 0;
  const panelOpen = !!panel && !isMobile;
  const [vh, setVh] = useState(800);
  const [vw, setVw] = useState(1200);
  useEffect(() => {
    const on = () => { setVh(window.innerHeight); setVw(window.innerWidth); };
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const sheetPeek = peekH + 20;
  // where the map buttons end on iPhone: the map is fitted below them
  const [capsuleBottom, setCapsuleBottom] = useState(0);
  const sheetW = floating ? Math.min(420, Math.round(vw * 0.5)) : 0;
  // shown by hand while a card is open on a narrower screen (it steps aside for the card otherwise)
  const [sidebarForced, setSidebarForced] = useState(false);
  const [wasPanelOpen, setWasPanelOpen] = useState(panelOpen);
  if (panelOpen !== wasPanelOpen) {
    setWasPanelOpen(panelOpen);
    if (!panelOpen) setSidebarForced(false);
  }
  const sidebarStepsAside = sidebar && !roomy && panelOpen && !sidebarForced;
  const showSidebar = sidebar && !touring && !sidebarStepsAside;
  const onSidebarButton = () => {
    if (sidebarStepsAside) setSidebarForced(true);
    else { setSidebarForced(false); toggleSidebar(); }
  };
  useEffect(() => { sidebarKey.current = onSidebarButton; });
  const insets: Insets = useMemo(
    () =>
      floating
        // iPad: the card floats at the bottom left; once it's pulled up, flights land beside it
        ? detent === "peek"
          ? { top: 64, right: 0, bottom: sheetPeek + FLOAT_GAP, left: 0, float: true }
          : { top: 64, right: 0, bottom: 0, left: sheetW + FLOAT_GAP, float: true }
        : isMobile
        ? { top: Math.max(64, capsuleBottom + 10), right: 0, bottom: detentHeight(detent === "full" ? "half" : detent, vh, sheetPeek), left: 0 }
        : touring
          // a tour: its card bottom left, the stop's card on the right, the map between them
          ? { top: 84, right: panelOpen ? 436 : 0, bottom: 24, left: 424 }
          : { top: 84, right: panelOpen ? 436 : 0, bottom: 150, left: showSidebar ? 320 : 0 },
    [isMobile, floating, sheetW, panelOpen, vh, detent, sheetPeek, showSidebar, touring, capsuleBottom],
  );
  const focus = useMemo(
    () => (!data ? null : person ? personFocus(data, person) : placeInfo ? placeFocus(data, placeInfo) : nearOpen && near ? nearFocus(data, near) : null),
    [person, placeInfo, data, nearOpen, near],
  );

  // while playing: a caption names the latest notable work in the window, like a title card in Memories
  const caption = useMemo(() => {
    if (!playing || !data) return null;
    const pool = visibleInnovations.filter((i) => i.attribution !== "culture");
    for (let j = pool.length - 1; j >= 0; j--) if (pool[j].awards?.length) return pool[j];
    for (let j = pool.length - 1; j >= 0; j--) if (pool[j].wiki) return pool[j];
    return pool[pool.length - 1] ?? null;
  }, [playing, data, visibleInnovations]);

  const toggleGroup = useCallback((g: GroupId, solo: boolean) => {
    setGroups((prev) => {
      if (solo) return prev.size === 1 && prev.has(g) ? new Set(ALL_GROUPS) : new Set([g]);
      const n = new Set(prev);
      if (n.has(g)) n.delete(g); else n.add(g);
      return n.size === 0 ? new Set(ALL_GROUPS) : n;
    });
  }, []);

  const resetFilters = useCallback(() => {
    setGroups(new Set(ALL_GROUPS));
    setCats(new Set(ALL_CATS));
    setRange([MIN_YEAR, MAX_YEAR]);
    setAward("all");
    setWomen(false);
  }, []);

  const filtersActive = groups.size !== ALL_GROUPS.length || cats.size !== ALL_CATS.length || award !== "all" || women || range[0] !== MIN_YEAR || range[1] !== MAX_YEAR;

  if (error) return <LoadingScreen error={error} bytes={bytes} />;
  if (!data || !palette) return <LoadingScreen bytes={bytes} />;

  // from inside a card, another card opens on top of it, and its back button returns
  const cardSelect = (id: string) => select(id, { fly: true, ensureVisible: true, nav: "push" });
  const cardPerson = (name: string) => openPerson(name, { nav: "push" });
  const cardPlace = (id: string) => openPlace(id, { nav: "push" });
  const timelineProps = {
    dots: data.dots,
    match: dotMatch,
    range,
    onRange: (r: [number, number]) => { setPlaying(false); setRange(r); },
    playing,
    onPlay: () => setPlaying((p) => !p),
    stats,
    rightInset: panelOpen ? 436 : 0,
    isMobile,
  };
  const legendProps = { groups, stats, onToggle: toggleGroup, cats, onCats: setCats, award, onAward: setAward, awardCounts, women, onWomen: setWomen, womenCount, filtersActive, onReset: resetFilters };
  const detailProps = !selected ? null : {
    inv: selected,
    data,
    images,
    isMobile,
    back,
    onClose: closeAll,
    onSelect: cardSelect,
    onPerson: cardPerson,
    onPlace: cardPlace,
    onPrev: () => step(-1),
    onNext: () => step(1),
    onBackToList: () => setPanel("list"),
    shareUrl: shareInnovation,
    position: visibleInnovations.findIndex((i) => i.id === selected.id),
    count: visibleInnovations.length,
  };
  const personProps = !person ? null : { name: person, data, images, isMobile, back, onClose: closeAll, onSelect: cardSelect, onPerson: cardPerson, onPlace: cardPlace, shareUrl: sharePerson };
  const placeProps = !placeInfo ? null : { place: placeInfo, data, images, wiki: placeWiki?.[placeInfo.id] ?? null, isMobile, back, onClose: closeAll, onSelect: cardSelect, onPerson: cardPerson, onPlace: cardPlace, shareUrl: sharePlace };
  const nearProps = { near, state: locating, data, isMobile, back, onClose: closeAll, onRetry: locate, onSelect: cardSelect, onPerson: cardPerson, onPlace: cardPlace };
  const listProps = { items: visibleInnovations, selectedId, onSelect: (id: string) => select(id, { fly: true }) };
  const captionImage = caption?.wiki ? images?.[caption.wiki] : undefined;
  const cardOpen = (panel === "detail" && !!selected) || (panel === "person" && !!person) || (panel === "place" && !!placeInfo) || (panel === "near" && nearOpen);
  const cardLabel = panel === "detail" && selected ? selected.title : panel === "person" && person ? person : panel === "place" && placeInfo ? placeInfo.name : panel === "near" && nearOpen ? "Near you" : "";
  const tourRunning = tourAuto && !!current && !!stopCard && sameCard(current, stopCard) && !searchOpen && !aboutOpen && !insightsOpen;
  const tourProps = touring
    ? {
        tour: tourDef!, stops: tourStops, at: tourAt, data, onGo: (i: number) => goStop(tourDef!, i), onEnd: endTour, auto: tourAuto, running: tourRunning, onAuto: () => setTourAuto((a) => !a), shareUrl: shareTour,
        onEdit: tourDef!.mine ? () => setEditing(tourDef!.id) : undefined,
        onSave: tourDef!.shared ? saveShared : undefined,
      }
    : null;
  // iPhone: the tour fills the sheet while its stop is showing (the stop's card underneath); a card opened from
  // it covers it, with a way back
  const tourInSheet = isMobile && touring && (!current || sameCard(current, stopCard));
  // keep a tour from someone's link: it becomes one of yours, and keeps playing
  function saveShared() {
    const g = shared && decodeGuide(shared.code);
    if (!g || !tour) return;
    const id = createGuide(g.title, g.stops, g.blurb);
    setTour({ id, stop: tour.stop });
    setShared(null);
  }
  const startTour = (t: Tour) => {
    setTourAuto(false);
    goStop(t, 0);
  };

  // ---- context menus: right-click or long-press anything that names an innovation, person, place or tour --
  const linkTo = (item: ItemRef) => {
    if (item.kind === "inv")
      return hasPages() ? new URL(`i/${encodeURIComponent(item.id)}`, pageUrl()).toString() : pageUrl() + "#" + encodeState({ ...viewState, ...bare, id: item.id });
    if (item.kind === "person") return pageUrl() + "#" + encodeState({ ...viewState, ...bare, person: item.id });
    const info = data.places.byId.get(item.id);
    return info?.works.length && hasPages() ? new URL(`at/${encodeURIComponent(item.id)}`, pageUrl()).toString() : pageUrl() + "#" + encodeState({ ...viewState, ...bare, place: item.id });
  };
  const menuActions: MenuActions = {
    open: (item) => {
      setSearchOpen(false);
      setToursOpen(false);
      if (item.kind === "inv") select(item.id, { fly: true, ensureVisible: true });
      else if (item.kind === "person") openPerson(item.id);
      else openPlace(item.id);
    },
    link: linkTo,
    place: (item) => {
      if (item.kind === "inv") {
        const inv = data.byId.get(item.id);
        return inv ? data.places.of(inv.location)?.id ?? null : null;
      }
      if (item.kind === "person") {
        const p = data.byPerson.get(item.id)?.[0]?.people.find((x) => x.name === item.id);
        return p?.birthplace ? data.places.of(p.birthplace)?.id ?? null : null;
      }
      return null;
    },
    edit: (id) => { setToursOpen(false); setSearchOpen(false); setEditing(id); },
    tourLink: (t) => {
      const g = library.guides.find((x) => x.id === t.id);
      if (g) return shareGuide(g);
      if (t.id === "shared" && shared) return pageUrl() + "#" + encodeState({ ...viewState, ...bare, tour: "shared", guide: shared.code });
      return hasPages() ? new URL(`tour/${encodeURIComponent(t.id)}`, pageUrl()).toString() : pageUrl() + "#" + encodeState({ ...viewState, ...bare, tour: t.id, stop: 0 });
    },
  };
  const hitTitle = (h: MapHit) => {
    if (h?.kind === "dot") return { item: { kind: "inv" as const, id: h.dot.innovation.id }, title: h.dot.innovation.title };
    if (h?.kind === "place") {
      const info = data.places.of(h.ref);
      return info ? { item: { kind: "place" as const, id: info.id }, title: info.name } : null;
    }
    return null;
  };
  const hit = hitTitle(mapHit);

  return (
    <MotionConfig reducedMotion="user">
    <MenuProvider value={menuActions}>
    <TooltipProvider delayDuration={300}>
      <main className="fixed inset-0 overflow-hidden bg-background text-foreground">
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div
              className="contents"
              onContextMenu={(e) => setMapHit(mapRef.current?.hitAt(e.clientX, e.clientY) ?? null)}
              onPointerDown={(e) => { if (e.pointerType !== "mouse") setMapHit(mapRef.current?.hitAt(e.clientX, e.clientY) ?? null); }}
            >
        <MapCanvas
          ref={mapRef}
          geo={data.geo}
          dots={data.dots}
          mode={mode}
          visible={visible}
          emphasis={emphasis}
          selected={selected}
          focus={focus}
          journeys={journeys}
          pulse={playing}
          palette={palette}
          insets={insets}
          project={data.project}
          onHover={(t, x, y) => setHover(t ? { ...t, x, y } : null)}
          onSelect={(dot) => (dot ? select(dot.innovation.id, { fly: false }) : person || place ? closeAll() : select(null))}
          hasPlace={(p) => !!data.places.of(p)}
          me={here}
          onMe={() => openNear({ nav: current && current.kind !== "near" ? "push" : "reset" })}
          onPlace={(p) => {
            const info = data.places.of(p);
            if (info && info.id !== place) openPlace(info.id, { nav: current ? "push" : "reset" });
          }}
        />
            </div>
          </ContextMenuTrigger>
          <ContextMenuContent>
            {hit ? (
              <ItemMenuItems item={hit.item} title={hit.title} />
            ) : (
              <MapMenuItems onSurprise={surprise} onFit={() => mapRef.current?.reset()} link={shareView} />
            )}
          </ContextMenuContent>
        </ContextMenu>

        {isMobile ? (
          <>
            <MapCapsule onInsights={() => setInsightsOpen(true)} onAbout={() => setAboutOpen(true)} journeys={journeys} onJourneys={() => setJourneys((j) => !j)} onNear={() => openNear()} nearOn={nearOpen} onBottom={floating ? undefined : setCapsuleBottom} />
            <Sheet
              key={tourInSheet || cardOpen ? "card" : "home"}
              width={floating ? sheetW : undefined}
              label={tourInSheet ? `Tour: ${tourDef!.title}` : cardOpen ? cardLabel : "Search, views and timeline"}
              vh={vh}
              peek={sheetPeek}
              detent={detent}
              detents={tourInSheet || cardOpen ? ["half", "full"] : ["peek", "half", "full"]}
              onDetent={setDetent}
              onDismiss={tourInSheet ? () => { endTour(); closeAll(); } : cardOpen ? closeAll : undefined}
            >
              {tourInSheet ? (
                <>
                  <TourSheetHeader {...tourProps!} onEnd={() => { endTour(); closeAll(); }} />
                  {panel === "detail" && selected && <DetailBody key={selected.id} {...detailProps!} back={null} embedded />}
                  {panel === "place" && placeInfo && <PlaceBody key={placeInfo.id} {...placeProps!} back={null} embedded />}
                </>
              ) : panel === "detail" && selected ? (
                <DetailBody key={selected.id} {...detailProps!} />
              ) : panel === "person" && person ? (
                <PersonBody key={person} {...personProps!} />
              ) : panel === "place" && placeInfo ? (
                <PlaceBody key={placeInfo.id} {...placeProps!} />
              ) : panel === "near" && nearOpen ? (
                <NearBody {...nearProps} />
              ) : (
                <MobileHome
                  detent={detent}
                  total={data.innovations.length}
                  onSearch={() => setSearchOpen(true)}
                  onSurprise={surprise}
                  mode={mode}
                  onMode={setMode}
                  timeline={timelineProps}
                  filters={legendProps}
                  list={listProps}
                  onPeek={setPeekH}
                  shareUrl={shareView}
                  tours={<ToursCarousel data={data} images={images} placeWiki={placeWiki} mine={mineTours} onStart={startTour} onAll={() => setToursOpen(true)} />}
                  thisYear={<ThisYearCarousel data={data} images={images} onSelect={(id) => select(id, { fly: true, ensureVisible: true })} />}
                />
              )}
            </Sheet>
          </>
        ) : (
          <>
            <TopBar
              mode={mode}
              onMode={setMode}
              stats={stats}
              total={data.innovations.length}
              onSearch={() => setSearchOpen(true)}
              onList={() => setPanel((p) => (p === "list" ? null : "list"))}
              listOpen={panel === "list"}
              onAbout={() => setAboutOpen(true)}
              onInsights={() => setInsightsOpen(true)}
              shareUrl={shareView}
              onSurprise={surprise}
              sidebar={showSidebar}
              onSidebar={onSidebarButton}
              filtersActive={filtersActive}
              onTours={() => setToursOpen(true)}
              touring={touring}
            />
            <AnimatePresence>
              {showSidebar && <LegendPanel key="legend" {...legendProps} emphasis={emphasis} onEmphasis={setEmphasis} />}
            </AnimatePresence>
            <MapControls
              className={cn(touring ? "bottom-4" : "bottom-[164px]", panelOpen ? "right-[452px]" : "right-4")}
              onZoomIn={() => mapRef.current?.zoomBy(1.6)}
              onZoomOut={() => mapRef.current?.zoomBy(1 / 1.6)}
              onReset={() => mapRef.current?.reset()}
              journeys={journeys}
              onJourneys={() => setJourneys((j) => !j)}
              onNear={() => openNear()}
              nearOn={nearOpen}
            />
            {!touring && <Timeline {...timelineProps} />}
            <AnimatePresence>{touring && <TourCard key="tour" {...tourProps!} />}</AnimatePresence>
            <AnimatePresence>
              {panel === "detail" && selected && (
                <SidePanel key="detail" label={`Details: ${selected.title}`}>
                  <DetailBody {...detailProps!} />
                </SidePanel>
              )}
              {panel === "person" && person && (
                <SidePanel key="person" label={person}>
                  <PersonBody key={person} {...personProps!} />
                </SidePanel>
              )}
              {panel === "place" && placeInfo && (
                <SidePanel key="place" label={placeInfo.name}>
                  <PlaceBody key={placeInfo.id} {...placeProps!} />
                </SidePanel>
              )}
              {panel === "near" && nearOpen && (
                <SidePanel key="near" label="Near you">
                  <NearBody {...nearProps} />
                </SidePanel>
              )}
              {panel === "list" && (
                <SidePanel key="list" label="List of innovations">
                  <ListBody {...listProps} onClose={() => setPanel(null)} />
                </SidePanel>
              )}
            </AnimatePresence>
          </>
        )}

        <Hint hidden={!!current || !!panel || playing || introOpen || touring} isMobile={isMobile} bottom={isMobile ? sheetPeek + 12 + (floating ? FLOAT_GAP : 0) : 170} />

        {hover && (!isMobile || finePointer) && <HoverCard dot={hover.dot} group={hover.group} x={hover.x} y={hover.y} mode={mode} />}

        <AnimatePresence>
          {playing && (
            <motion.div
              key="caption"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className={
                isMobile
                  ? "glass-strong pointer-events-none absolute top-[max(12px,env(safe-area-inset-top))] left-3 z-20 w-[calc(100%-80px)] max-w-[420px] rounded-3xl px-4 py-3"
                  : "glass-strong pointer-events-none absolute bottom-[164px] left-4 z-20 w-[380px] rounded-3xl px-5 py-4"
              }
              aria-live="polite"
            >
              <div className={isMobile ? "font-display text-[1.75rem] leading-none font-semibold tracking-[-0.03em] tabular" : "font-display text-[2.5rem] leading-none font-semibold tracking-[-0.03em] tabular"}>
                {fmtYear(range[1])}
              </div>
              {caption && (
                <div className="mt-2.5 flex items-center gap-3">
                  <CaptionThumb key={caption.id} inv={caption} image={captionImage} />
                  <div className="min-w-0">
                    <div className="text-[0.9375rem] leading-snug font-semibold">
                      {caption.title}
                      {caption.yearLabel !== fmtYear(range[1]) && <span className="font-normal whitespace-nowrap text-muted-foreground tabular"> · {caption.yearLabel}</span>}
                    </div>
                    <div className="truncate text-[0.8125rem] text-muted-foreground">{caption.people.map((p) => p.name).join(", ")}</div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <SearchDialog
          open={searchOpen}
          onOpenChange={setSearchOpen}
          data={data}
          images={images}
          placeWiki={placeWiki}
          onSelect={(id) => { setSearchOpen(false); select(id, { fly: true, ensureVisible: true }); }}
          onPerson={(name) => { setSearchOpen(false); openPerson(name); }}
          onPlace={(id) => { setSearchOpen(false); openPlace(id); }}
        />
        <TourGallery
          open={toursOpen}
          onOpenChange={setToursOpen}
          data={data}
          images={images}
          placeWiki={placeWiki}
          mine={mineTours}
          onStart={startTour}
          onEdit={(id) => {
            setToursOpen(false);
            setEditing(id);
          }}
        />
        <GuideEditor
          id={editing}
          onClose={() => setEditing(null)}
          data={data}
          onPlay={(t) => {
            setEditing(null);
            startTour(t);
          }}
          shareUrl={shareGuide}
        />
        <InsightsDialog
          open={insightsOpen}
          onOpenChange={setInsightsOpen}
          dots={data.dots}
          visible={visible}
          filtersActive={filtersActive}
          hasWomen={womenCount > 0}
          visibleAll={visibleAll}
          onSelect={(id) => { setInsightsOpen(false); select(id, { fly: true, ensureVisible: true }); }}
          onPerson={(name) => { setInsightsOpen(false); openPerson(name); }}
        />
        <IntroDialog
          open={introOpen}
          onOpenChange={setIntroOpen}
          total={data.innovations.length}
          people={data.dots.length}
          onSurprise={() => { setIntroOpen(false); setTimeout(surprise, 250); }}
          onTours={() => { setIntroOpen(false); setTimeout(() => setToursOpen(true), 200); }}
        />
        <AboutDialog onIntro={() => { setAboutOpen(false); setIntroOpen(true); }} open={aboutOpen} onOpenChange={setAboutOpen} total={data.innovations.length} people={data.dots.length} />
        <LaunchFade />
      </main>
    </TooltipProvider>
    </MenuProvider>
    </MotionConfig>
  );
}

/**
 * The playback caption's picture: the field's symbol on a tile straight away, and the photo fading in over it
 * once it has loaded, so the caption never shows an empty box or changes size.
 */
function CaptionThumb({ inv, image }: { inv: Innovation; image: ImageEntry | undefined }) {
  const [loaded, setLoaded] = useState(false);
  const Icon = CATEGORY_BY_ID[inv.category]?.icon;
  return (
    <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--fill)]">
      {Icon && <Icon className="size-5" style={{ color: `var(--g-${inv.people[0].group})` }} aria-hidden />}
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnail
        <img
          src={imageUrl(image, 48)}
          alt=""
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          className={cn("absolute inset-0 size-full transition-opacity duration-300", isPhoto(image) ? "object-cover" : "bg-white object-contain p-1", loaded ? "opacity-100" : "opacity-0")}
        />
      )}
    </span>
  );
}
