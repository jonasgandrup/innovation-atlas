"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { loadAtlas, type AtlasData } from "@/lib/data";
import type { Dot, Innovation, Mode } from "@/lib/types";
import { AWARD_FILTERS, CATEGORIES, GROUPS, type AwardFilterId, type CategoryId, type GroupId } from "@/lib/taxonomy";
import { MAX_YEAR, MIN_YEAR, tToYear, yearToT } from "@/lib/timescale";
import { awardMatches, fmtYearShort } from "@/lib/utils";
import { decodeHash, encodeState, type ViewState } from "@/lib/url-state";
import { usePalette } from "@/hooks/use-palette";
import { useMediaQuery } from "@/hooks/use-media-query";
import { MapCanvas, type Insets, type MapHandle } from "./map-canvas";
import { TopBar } from "./top-bar";
import { LegendPanel, LegendChips } from "./legend-panel";
import { Timeline } from "./timeline";
import { DetailPanel } from "./detail-panel";
import { ListPanel } from "./list-panel";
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
  const [panel, setPanel] = useState<"detail" | "list" | null>(null);
  const [hover, setHover] = useState<{ dot: Dot; x: number; y: number } | null>(null);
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
      if (!id || !data) {
        setPanel((p) => (p === "detail" ? null : p));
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
      if (opts.fly) requestAnimationFrame(() => mapRef.current?.flyToInnovation(inv));
    },
    [data, range, cats, groups, awardFamilies, women],
  );

  // ---- the view lives in the URL hash, so it can be shared or bookmarked ----------------------
  const viewState: ViewState = useMemo(
    () => ({ mode, range, cats: [...cats], groups: [...groups], award, women, id: selectedId }),
    [mode, range, cats, groups, award, women, selectedId],
  );
  const shareUrl = useCallback(
    (withSelection = true) => {
      const h = encodeState(withSelection ? viewState : { ...viewState, id: null });
      return location.href.split("#")[0] + (h ? "#" + h : "");
    },
    [viewState],
  );
  const hydrated = useRef(false);
  useEffect(() => {
    if (!data) return;
    const apply = () => {
      const s = decodeHash(location.hash);
      const legacy = !!s.id && Object.keys(s).length === 1; // an old #id link: make sure it can be seen
      if (s.mode) setMode(s.mode);
      if (s.range) setRange(s.range);
      if (s.cats) setCats(new Set(s.cats));
      if (s.groups) setGroups(new Set(s.groups));
      if (s.award) setAward(s.award);
      if (s.women !== undefined) setWomen(s.women);
      if (s.id && data.byId.has(s.id)) select(s.id, { fly: true, ensureVisible: legacy });
      return Object.keys(s).length > 0;
    };
    const hadState = apply();
    hydrated.current = true;
    // first visit (and not arriving on a shared link): welcome, once the map has drawn
    const intro = !hadState && !introSeen() ? setTimeout(() => setIntroOpen(true), 500) : undefined;
    window.addEventListener("hashchange", apply);
    return () => { clearTimeout(intro); window.removeEventListener("hashchange", apply); };
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!hydrated.current) return;
    const t = setTimeout(() => {
      const h = encodeState(viewState);
      try { history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); } catch {}
    }, 350);
    return () => clearTimeout(t);
  }, [viewState]);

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
      if (typing || searchOpen || aboutOpen || insightsOpen || introOpen) return;
      if (e.key === "/") { e.preventDefault(); setSearchOpen(true); }
      else if (e.key === "Escape") { if (selectedId) select(null); else if (panel) setPanel(null); }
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
  }, [searchOpen, aboutOpen, insightsOpen, introOpen, selectedId, panel, select, step, surprise]);

  // ---- play through time ---------------------------------------------------------------------
  const rangeRef = useRef(range);
  useEffect(() => { rangeRef.current = range; }, [range]);
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = 0;
    const lo = rangeRef.current[0];
    let t = rangeRef.current[1] >= MAX_YEAR - 1 ? yearToT(lo) + 0.004 : yearToT(rangeRef.current[1]);
    const tick = (now: number) => {
      const dt = last ? now - last : 16;
      last = now;
      t = Math.min(1, t + dt / 26000);
      setRange([lo, tToYear(t)]);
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
  const insets: Insets = useMemo(
    () =>
      isMobile
        ? { top: 184, right: 0, bottom: panel ? Math.round(vh * 0.56) : 150, left: 0 }
        : { top: 84, right: panelOpen ? 436 : 0, bottom: 150, left: 320 },
    [isMobile, panelOpen, panel, vh],
  );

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
          journeys={journeys}
          palette={palette}
          insets={insets}
          project={data.project}
          onHover={(dot, x, y) => setHover(dot ? { dot, x, y } : null)}
          onSelect={(dot) => select(dot ? dot.innovation.id : null, { fly: false })}
        />

        <TopBar
          mode={mode}
          onMode={setMode}
          stats={stats}
          total={data.innovations.length}
          isMobile={isMobile}
          onSearch={() => setSearchOpen(true)}
          onList={() => setPanel((p) => (p === "list" ? null : "list"))}
          listOpen={panel === "list"}
          onAbout={() => setAboutOpen(true)}
          onInsights={() => setInsightsOpen(true)}
          shareUrl={shareUrl}
          onSurprise={surprise}
        />

        {isMobile ? (
          <LegendChips groups={groups} stats={stats} onToggle={toggleGroup} cats={cats} onCats={setCats} award={award} onAward={setAward} awardCounts={awardCounts} women={women} onWomen={setWomen} womenCount={womenCount} filtersActive={filtersActive} onReset={resetFilters} />
        ) : (
          <LegendPanel
            groups={groups}
            stats={stats}
            emphasis={emphasis}
            onEmphasis={setEmphasis}
            onToggle={toggleGroup}
            cats={cats}
            onCats={setCats}
            award={award}
            onAward={setAward}
            awardCounts={awardCounts}
            women={women}
            onWomen={setWomen}
            womenCount={womenCount}
            filtersActive={filtersActive}
            onReset={resetFilters}
          />
        )}

        <MapControls
          className={isMobile ? "bottom-[164px] right-3" : panelOpen ? "bottom-[164px] right-[452px]" : "bottom-[164px] right-4"}
          onZoomIn={() => mapRef.current?.zoomBy(1.6)}
          onZoomOut={() => mapRef.current?.zoomBy(1 / 1.6)}
          onReset={() => mapRef.current?.reset()}
          journeys={journeys}
          onJourneys={() => setJourneys((j) => !j)}
          onSurprise={isMobile ? surprise : undefined}
        />

        <Timeline
          dots={data.dots}
          match={dotMatch}
          range={range}
          onRange={(r) => { setPlaying(false); setRange(r); }}
          playing={playing}
          onPlay={() => setPlaying((p) => !p)}
          stats={stats}
          rightInset={panelOpen ? 436 : 0}
          isMobile={isMobile}
        />

        <AnimatePresence>
          {panel === "detail" && selected && (
            <DetailPanel
              key="detail"
              inv={selected}
              data={data}
              isMobile={isMobile}
              onClose={() => select(null)}
              onSelect={(id) => select(id, { fly: true, ensureVisible: true })}
              onPrev={() => step(-1)}
              onNext={() => step(1)}
              onBackToList={() => setPanel("list")}
              shareUrl={shareUrl}
              position={visibleInnovations.findIndex((i) => i.id === selected.id)}
              count={visibleInnovations.length}
            />
          )}
          {panel === "list" && (
            <ListPanel
              key="list"
              items={visibleInnovations}
              isMobile={isMobile}
              selectedId={selectedId}
              onClose={() => setPanel(null)}
              onSelect={(id) => select(id, { fly: true })}
            />
          )}
        </AnimatePresence>

        <Hint hidden={!!selectedId || !!panel || playing || introOpen} isMobile={isMobile} />

        {hover && !isMobile && <HoverCard dot={hover.dot} x={hover.x} y={hover.y} mode={mode} />}

        {playing && (
          <div className="pointer-events-none absolute inset-x-0 top-[18%] z-10 text-center font-semibold tracking-tight text-foreground/[0.08] tabular" style={{ fontSize: "clamp(72px, 14vw, 200px)", lineHeight: 1 }}>
            {fmtYearShort(range[1])}
          </div>
        )}

        <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} innovations={data.innovations} onSelect={(id) => { setSearchOpen(false); select(id, { fly: true, ensureVisible: true }); }} />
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
