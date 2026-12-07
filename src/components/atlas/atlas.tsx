"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { loadAtlas, type AtlasData } from "@/lib/data";
import type { Dot, Innovation, Mode } from "@/lib/types";
import { AWARD_FILTERS, CATEGORIES, GROUPS, type AwardFilterId, type CategoryId, type GroupId } from "@/lib/taxonomy";
import { MAX_YEAR, MIN_YEAR, tToYear, yearToT } from "@/lib/timescale";
import { awardMatches, fmtYear } from "@/lib/utils";
import { useImages, imageUrl } from "@/lib/images";
import { decodeHash, encodeState, type ViewState } from "@/lib/url-state";
import { usePalette } from "@/hooks/use-palette";
import { useMediaQuery } from "@/hooks/use-media-query";
import { MapCanvas, type HoverTarget, type Insets, type MapHandle } from "./map-canvas";
import { TopBar } from "./top-bar";
import { LegendPanel } from "./legend-panel";
import { Timeline } from "./timeline";
import { DetailBody } from "./detail-panel";
import { PersonBody } from "./person-panel";
import { ListBody } from "./list-panel";
import { Sheet, detentHeight, type Detent } from "./sheet";
import { MobileHome, MapCapsule } from "./mobile-home";
import { HoverCard } from "./hover-card";
import { SearchDialog } from "./search-dialog";
import { AboutDialog } from "./about-dialog";
import { InsightsDialog } from "./insights-dialog";
import { IntroDialog, introSeen } from "./intro-dialog";
import { MapControls } from "./map-controls";
import { LoadingScreen } from "./loading-screen";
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

/** The side panel on larger screens: one card on the right, sliding in. */
function SidePanel({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <motion.aside
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 36 }}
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
  const isMobile = useMediaQuery("(max-width: 720px)");

  const [mode, setMode] = useState<Mode>("heritage");
  const [range, setRange] = useState<[number, number]>([MIN_YEAR, MAX_YEAR]);
  const [groups, setGroups] = useState<Set<GroupId>>(() => new Set(ALL_GROUPS));
  const [cats, setCats] = useState<Set<CategoryId>>(() => new Set(ALL_CATS));
  const [award, setAward] = useState<AwardFilterId>("all");
  const [women, setWomen] = useState(false);
  const [emphasis, setEmphasis] = useState<GroupId | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  /** The innovation a person page was opened from, for its back button. */
  const [personFrom, setPersonFrom] = useState<string | null>(null);
  const [panel, setPanel] = useState<"detail" | "list" | "person" | null>(null);
  const [hover, setHover] = useState<(HoverTarget & { x: number; y: number }) | null>(null);
  // the sidebar choice is remembered (the server render is the loading screen, so reading storage here is safe)
  const [sidebar, setSidebar] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) !== "0"; } catch { return true; }
  });
  const [detent, setDetent] = useState<Detent>("peek");
  const [peekH, setPeekH] = useState(300);
  const images = useImages();
  const [searchOpen, setSearchOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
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

  // ---- selection ---------------------------------------------------------------------------
  const select = useCallback(
    (id: string | null, opts: { fly?: boolean; ensureVisible?: boolean } = {}) => {
      setSelectedId(id);
      setHover(null);
      setPerson(null);
      setPersonFrom(null);
      if (!id || !data) {
        setPanel((p) => (p === "detail" || p === "person" ? null : p));
        setDetent("peek");
        return;
      }
      const inv = data.byId.get(id);
      if (!inv) return;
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
    [data, range, cats, groups, awardFamilies, women],
  );

  // a person's page: their life and every work, with all their dots lit on the map
  const openPerson = useCallback(
    (name: string, opts: { fly?: boolean } = { fly: true }) => {
      if (!data) return;
      const works = data.byPerson.get(name);
      if (!works) return;
      setPersonFrom(selectedId && data.byId.get(selectedId)?.people.some((p) => p.name === name) ? selectedId : null);
      setPerson(name);
      setSelectedId(null);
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
      if (opts.fly) requestAnimationFrame(() => mapRef.current?.flyToPerson(name, works));
    },
    [data, selectedId, range, cats, groups, awardFamilies, women],
  );
  const closeAll = useCallback(() => {
    setSelectedId(null);
    setPerson(null);
    setPersonFrom(null);
    setPanel(null);
    setDetent("peek");
  }, []);

  // ---- the view lives in the URL hash, so it can be shared or bookmarked ----------------------
  // Opening an innovation or a person adds a history entry, so Back closes it, as in any app;
  // filter and time changes replace the current entry.
  const viewState: ViewState = useMemo(
    () => ({ mode, range, cats: [...cats], groups: [...groups], award, women, id: selectedId, person }),
    [mode, range, cats, groups, award, women, selectedId, person],
  );
  const pageUrl = () => location.href.split("#")[0];
  const shareView = useCallback(() => {
    const h = encodeState({ ...viewState, id: null, person: null });
    return pageUrl() + (h ? "#" + h : "");
  }, [viewState]);
  const shareInnovation = useCallback(() => {
    if (!selectedId) return shareView();
    // a page per innovation gives a proper preview in Messages, Slack and the like (not in the single-file build)
    if (document.querySelector('meta[name="atlas:pages"]')?.getAttribute("content") === "1")
      return new URL(`i/${encodeURIComponent(selectedId)}`, pageUrl()).toString();
    return pageUrl() + "#" + encodeState({ ...viewState, person: null });
  }, [selectedId, viewState, shareView]);
  const sharePerson = useCallback(() => pageUrl() + "#" + encodeState({ ...viewState, id: null }), [viewState]);

  const hydrated = useRef(false);
  const lastOpen = useRef("|");
  const latest = useRef({ select, openPerson, closeAll });
  useEffect(() => { latest.current = { select, openPerson, closeAll }; });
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
      lastOpen.current = `${s.id ?? ""}|${s.person ?? ""}`;
      if (s.person && data.byPerson.has(s.person)) {
        latest.current.openPerson(s.person, { fly: true });
        if (s.id && data.byId.has(s.id)) setPersonFrom(s.id);
      } else if (s.id && data.byId.has(s.id)) latest.current.select(s.id, { fly: true, ensureVisible: legacy });
      else if (full) latest.current.closeAll();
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
    const open = `${selectedId ?? ""}|${person ?? ""}`;
    const write = () => {
      const h = encodeState(viewState);
      const url = h ? "#" + h : location.pathname + location.search;
      try {
        if (open !== lastOpen.current && (selectedId || person)) history.pushState(null, "", url);
        else history.replaceState(null, "", url);
      } catch {}
      lastOpen.current = open;
    };
    if (open !== lastOpen.current) { write(); return; }
    const t = setTimeout(write, 350);
    return () => clearTimeout(t);
  }, [viewState, selectedId, person]);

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
        toggleSidebar();
        return;
      }
      if (typing || searchOpen || aboutOpen || insightsOpen || introOpen) return;
      if (e.key === "/") { e.preventDefault(); setSearchOpen(true); }
      else if (e.key === "Escape") { if (selectedId || person) closeAll(); else if (panel) setPanel(null); else if (playing) setPlaying(false); }
      else if (e.key === "ArrowRight" && selectedId) step(1);
      else if (e.key === "ArrowLeft" && selectedId) step(-1);
      else if (e.key === "1") setMode("heritage");
      else if (e.key === "2") setMode("birthplace");
      else if (e.key === "3") setMode("location");
      else if (e.key.toLowerCase() === "j") setJourneys((j) => !j);
      else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) surprise();
      else if (e.key.toLowerCase() === "i" && !e.metaKey && !e.ctrlKey) setInsightsOpen(true);
      else if (e.key === "?") setAboutOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen, aboutOpen, insightsOpen, introOpen, selectedId, person, panel, playing, step, surprise, toggleSidebar, closeAll]);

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
  const panelOpen = !!panel && !isMobile;
  const [vh, setVh] = useState(800);
  useEffect(() => {
    const on = () => setVh(window.innerHeight);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const sheetPeek = peekH + 20;
  const insets: Insets = useMemo(
    () =>
      isMobile
        ? { top: 64, right: 0, bottom: detentHeight(detent === "full" ? "half" : detent, vh, sheetPeek), left: 0 }
        : { top: 84, right: panelOpen ? 436 : 0, bottom: 150, left: sidebar ? 320 : 0 },
    [isMobile, panelOpen, vh, detent, sheetPeek, sidebar],
  );
  const focus = useMemo(() => (person && data ? { name: person, works: data.byPerson.get(person) ?? [] } : null), [person, data]);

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
    onClose: closeAll,
    onSelect: (id: string) => select(id, { fly: true, ensureVisible: true }),
    onPerson: (name: string) => openPerson(name),
    onPrev: () => step(-1),
    onNext: () => step(1),
    onBackToList: () => setPanel("list"),
    shareUrl: shareInnovation,
    position: visibleInnovations.findIndex((i) => i.id === selected.id),
    count: visibleInnovations.length,
  };
  const personProps = !person ? null : {
    name: person,
    data,
    images,
    isMobile,
    fromTitle: personFrom ? data.byId.get(personFrom)?.title ?? null : null,
    onBack: () => personFrom && select(personFrom, { fly: true }),
    onClose: closeAll,
    onSelect: (id: string) => select(id, { fly: true, ensureVisible: true }),
    onPerson: (name: string) => openPerson(name),
    shareUrl: sharePerson,
  };
  const listProps = { items: visibleInnovations, selectedId, onSelect: (id: string) => select(id, { fly: true }) };
  const captionImage = caption?.wiki ? images?.[caption.wiki] : undefined;

  return (
    <TooltipProvider delayDuration={300}>
      <main className="fixed inset-0 overflow-hidden bg-background text-foreground">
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
          onSelect={(dot) => (dot ? select(dot.innovation.id, { fly: false }) : person ? closeAll() : select(null))}
        />

        {isMobile ? (
          <>
            <MapCapsule onInsights={() => setInsightsOpen(true)} onAbout={() => setAboutOpen(true)} journeys={journeys} onJourneys={() => setJourneys((j) => !j)} />
            <Sheet
              key={panel === "detail" || panel === "person" ? "card" : "home"}
              label={panel === "detail" && selected ? selected.title : panel === "person" && person ? person : "Search, views and timeline"}
              vh={vh}
              peek={sheetPeek}
              detent={detent}
              detents={panel === "detail" || panel === "person" ? ["half", "full"] : ["peek", "half", "full"]}
              onDetent={setDetent}
              onDismiss={panel === "detail" || panel === "person" ? closeAll : undefined}
            >
              {panel === "detail" && selected ? (
                <DetailBody key={selected.id} {...detailProps!} />
              ) : panel === "person" && person ? (
                <PersonBody key={person} {...personProps!} />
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
              sidebar={sidebar}
              onSidebar={toggleSidebar}
              filtersActive={filtersActive}
            />
            <AnimatePresence>
              {sidebar && <LegendPanel key="legend" {...legendProps} emphasis={emphasis} onEmphasis={setEmphasis} />}
            </AnimatePresence>
            <MapControls
              className={panelOpen ? "bottom-[164px] right-[452px]" : "bottom-[164px] right-4"}
              onZoomIn={() => mapRef.current?.zoomBy(1.6)}
              onZoomOut={() => mapRef.current?.zoomBy(1 / 1.6)}
              onReset={() => mapRef.current?.reset()}
              journeys={journeys}
              onJourneys={() => setJourneys((j) => !j)}
            />
            <Timeline {...timelineProps} />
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
              {panel === "list" && (
                <SidePanel key="list" label="List of innovations">
                  <ListBody {...listProps} onClose={() => setPanel(null)} />
                </SidePanel>
              )}
            </AnimatePresence>
          </>
        )}

        <Hint hidden={!!selectedId || !!person || !!panel || playing || introOpen} isMobile={isMobile} bottom={isMobile ? sheetPeek + 12 : 170} />

        {hover && !isMobile && <HoverCard dot={hover.dot} group={hover.group} x={hover.x} y={hover.y} mode={mode} />}

        <AnimatePresence>
          {playing && (
            <motion.div
              key="caption"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className={
                isMobile
                  ? "glass-strong pointer-events-none absolute top-[max(12px,env(safe-area-inset-top))] left-3 z-20 w-[calc(100%-80px)] rounded-3xl px-4 py-3"
                  : "glass-strong pointer-events-none absolute bottom-[164px] left-4 z-20 w-[380px] rounded-3xl px-5 py-4"
              }
              aria-live="polite"
            >
              <div className={isMobile ? "font-display text-[28px] leading-none font-semibold tracking-[-0.03em] tabular" : "font-display text-[40px] leading-none font-semibold tracking-[-0.03em] tabular"}>
                {fmtYear(range[1])}
              </div>
              {caption && (
                <div className="mt-2.5 flex items-center gap-3">
                  {captionImage ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnail
                    <img src={imageUrl(captionImage, 48)} alt="" referrerPolicy="no-referrer" className="size-12 shrink-0 rounded-xl bg-[var(--fill)] object-cover" />
                  ) : (
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--g-${caption.people[0].group})` }} />
                  )}
                  <div className="min-w-0">
                    <div className="text-[15px] leading-snug font-semibold">
                      {caption.title}
                      {caption.yearLabel !== fmtYear(range[1]) && <span className="font-normal text-muted-foreground tabular"> · {caption.yearLabel}</span>}
                    </div>
                    <div className="truncate text-[13px] text-muted-foreground">{caption.people.map((p) => p.name).join(", ")}</div>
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
          onSelect={(id) => { setSearchOpen(false); select(id, { fly: true, ensureVisible: true }); }}
          onPerson={(name) => { setSearchOpen(false); openPerson(name); }}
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
        />
        <IntroDialog
          open={introOpen}
          onOpenChange={setIntroOpen}
          total={data.innovations.length}
          people={data.dots.length}
          onSurprise={() => { setIntroOpen(false); setTimeout(surprise, 250); }}
        />
        <AboutDialog onIntro={() => { setAboutOpen(false); setIntroOpen(true); }} open={aboutOpen} onOpenChange={setAboutOpen} total={data.innovations.length} people={data.dots.length} />
      </main>
    </TooltipProvider>
  );
}
