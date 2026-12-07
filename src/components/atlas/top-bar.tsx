"use client";
import { ChartNoAxesColumn, Info, List, PanelLeft, Route, Search, Shuffle } from "lucide-react";
import type { Mode } from "@/lib/types";
import { MODES } from "@/lib/taxonomy";
import { cn, fmtInt } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Segmented } from "./segmented";
import { SharePopover } from "./share-popover";
import type { Stats } from "./atlas";

/** Larger screens. On iPhone the same controls live in the sheet (mobile-home.tsx). */
export function TopBar({
  mode, onMode, stats, total, onSearch, onList, listOpen, onAbout, onInsights, onSurprise, shareUrl, sidebar, onSidebar, filtersActive, onTours, touring,
}: {
  mode: Mode;
  onMode: (m: Mode) => void;
  stats: Stats;
  total: number;
  onSearch: () => void;
  onList: () => void;
  listOpen: boolean;
  onAbout: () => void;
  onInsights: () => void;
  onSurprise: () => void;
  shareUrl: () => string;
  sidebar: boolean;
  onSidebar: () => void;
  filtersActive: boolean;
  onTours: () => void;
  /** A tour is running: the sidebar stays out of the way until it ends. */
  touring: boolean;
}) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 pt-4">
      <div className="glass pointer-events-auto flex min-w-0 items-center gap-1 justify-self-start rounded-2xl py-1.5 pr-4 pl-1.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={onSidebar}
              disabled={touring}
              aria-pressed={sidebar}
              aria-label={sidebar ? "Hide sidebar" : "Show sidebar"}
              className="relative grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors outline-none hover:bg-[var(--fill)] hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40"
            >
              <PanelLeft className="size-[18px]" />
              {!sidebar && filtersActive && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-[var(--accent)] shadow-[0_0_0_2px_var(--glass-strong)]" aria-label="Filters are on" />}
            </button>
          </TooltipTrigger>
          <TooltipContent>{sidebar ? "Hide sidebar" : "Show sidebar"} <Kbd className="ml-1">⌃⌘S</Kbd></TooltipContent>
        </Tooltip>
        <div className="min-w-0">
          <h1 className="font-display text-[19px] leading-tight font-semibold tracking-[-0.022em]">Innovation Atlas</h1>
          <p className="truncate text-[13px] text-muted-foreground tabular">
            {stats.innovations === total ? `${fmtInt(total)} innovations` : `${fmtInt(stats.innovations)} of ${fmtInt(total)} innovations`} · {fmtInt(stats.people)} people
          </p>
        </div>
      </div>
      <div className="pointer-events-auto">
        <Segmented value={mode} onChange={onMode} options={MODES.map((m) => ({ id: m.id, label: m.label, title: `${m.long} (${MODES.indexOf(m) + 1})` }))} />
      </div>
      <div className="flex justify-end">
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <Button variant="glass" onClick={onSearch} className="pr-2.5 pl-3.5 text-muted-foreground hover:text-foreground">
            <Search />
            <span className="text-[14px]">Search</span>
            <Kbd className="ml-1">⌘K</Kbd>
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="glass" onClick={onTours} className={cn("pr-3.5 pl-3", touring && "text-[var(--accent)]")}>
                <Route />
                <span className="text-[14px]">Tours</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Guided tours <Kbd className="ml-1">T</Kbd></TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="glass" size="icon" onClick={onSurprise} aria-label="Surprise me: open a random innovation">
                <Shuffle />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Surprise me <Kbd className="ml-1">R</Kbd></TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="glass" size="icon" onClick={onInsights} aria-label="Insights: charts of the data">
                <ChartNoAxesColumn />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Insights <Kbd className="ml-1">I</Kbd></TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="glass" size="icon" onClick={onList} aria-label="List view" aria-pressed={listOpen} className={cn(listOpen && "bg-[var(--fill-strong)]")}>
                <List />
              </Button>
            </TooltipTrigger>
            <TooltipContent>List view</TooltipContent>
          </Tooltip>
          <SharePopover getUrl={shareUrl} label="Share this view" />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="glass" size="icon" onClick={onAbout} aria-label="About this map">
                <Info />
              </Button>
            </TooltipTrigger>
            <TooltipContent>About & method</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </header>
  );
}
