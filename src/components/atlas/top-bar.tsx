"use client";
import { ChartNoAxesColumn, Info, List, Search, Shuffle } from "lucide-react";
import type { Mode } from "@/lib/types";
import { MODES } from "@/lib/taxonomy";
import { cn, fmtInt } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Segmented } from "./segmented";
import { SharePopover } from "./share-popover";
import type { Stats } from "./atlas";

export function TopBar({
  mode, onMode, stats, total, isMobile, onSearch, onList, listOpen, onAbout, onInsights, onSurprise, shareUrl,
}: {
  mode: Mode;
  onMode: (m: Mode) => void;
  stats: Stats;
  total: number;
  isMobile: boolean;
  onSearch: () => void;
  onList: () => void;
  listOpen: boolean;
  onAbout: () => void;
  onInsights: () => void;
  onSurprise: () => void;
  shareUrl: (withSelection?: boolean) => string;
}) {
  const brand = (
    <div className="glass pointer-events-auto min-w-0 justify-self-start rounded-2xl px-3.5 py-1.5 sm:px-4 sm:py-2">
      <h1 className="font-display text-[17px] leading-tight font-semibold tracking-[-0.022em] sm:text-[19px]">Innovation Atlas</h1>
      <p className="truncate text-[13px] text-muted-foreground tabular">
        {stats.innovations === total ? `${fmtInt(total)} innovations` : `${fmtInt(stats.innovations)} of ${fmtInt(total)} innovations`} · {fmtInt(stats.people)} people
      </p>
    </div>
  );
  const actions = (
    <div className={cn("pointer-events-auto flex shrink-0 items-center", isMobile ? "gap-1.5 [&_button]:size-9" : "gap-2")}>
      {isMobile ? (
        <Button variant="glass" size="icon" onClick={onSearch} aria-label="Search">
          <Search />
        </Button>
      ) : (
        <Button variant="glass" onClick={onSearch} className="pr-2.5 pl-3.5 text-muted-foreground hover:text-foreground">
          <Search />
          <span className="text-[14px]">Search</span>
          <Kbd className="ml-1">⌘K</Kbd>
        </Button>
      )}
      {!isMobile && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="glass" size="icon" onClick={onSurprise} aria-label="Surprise me: open a random innovation">
              <Shuffle />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Surprise me <Kbd className="ml-1">R</Kbd></TooltipContent>
        </Tooltip>
      )}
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
          <Button variant="glass" size="icon" onClick={onList} aria-label="List view" aria-pressed={listOpen} className={listOpen ? "bg-[var(--fill-strong)]" : ""}>
            <List />
          </Button>
        </TooltipTrigger>
        <TooltipContent>List view</TooltipContent>
      </Tooltip>
      {!isMobile && <SharePopover getUrl={() => shareUrl(false)} label="Share this view" />}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="glass" size="icon" onClick={onAbout} aria-label="About this map">
            <Info />
          </Button>
        </TooltipTrigger>
        <TooltipContent>About & method</TooltipContent>
      </Tooltip>
    </div>
  );

  if (isMobile) {
    return (
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-3 px-3 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-3">
          {brand}
          {actions}
        </div>
        <div className="pointer-events-auto">
          <Segmented value={mode} onChange={onMode} options={MODES.map((m) => ({ id: m.id, label: m.id === "location" ? "Where made" : m.label, title: m.long }))} size="sm" />
        </div>
      </header>
    );
  }

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 pt-4">
      {brand}
      <div className="pointer-events-auto">
        <Segmented value={mode} onChange={onMode} options={MODES.map((m) => ({ id: m.id, label: m.label, title: `${m.long} (${MODES.indexOf(m) + 1})` }))} />
      </div>
      <div className="flex justify-end">{actions}</div>
    </header>
  );
}
