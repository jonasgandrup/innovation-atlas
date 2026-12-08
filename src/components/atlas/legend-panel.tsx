"use client";
import { motion } from "motion/react";
import { Award, Check, ChevronDown, RotateCcw, SlidersHorizontal, Venus } from "lucide-react";
import { AWARD_FILTERS, CATEGORIES, GROUPS, type AwardFilterId, type CategoryId, type GroupId } from "@/lib/taxonomy";
import { cn, fmtInt } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import type { Stats } from "./atlas";
import { MadeBy } from "./made-by";

type Common = {
  groups: Set<GroupId>;
  stats: Stats;
  onToggle: (g: GroupId, solo: boolean) => void;
  cats: Set<CategoryId>;
  onCats: (c: Set<CategoryId>) => void;
  award: AwardFilterId;
  onAward: (a: AwardFilterId) => void;
  awardCounts: Record<AwardFilterId, number>;
  women: boolean;
  onWomen: (w: boolean) => void;
  womenCount: number;
  filtersActive: boolean;
  onReset: () => void;
};

export function FieldsFilter({ cats, onCats, compact }: { cats: Set<CategoryId>; onCats: (c: Set<CategoryId>) => void; compact?: boolean }) {
  const all = cats.size === CATEGORIES.length;
  const label = all ? "All fields" : cats.size === 1 ? CATEGORIES.find((c) => cats.has(c.id as CategoryId))?.label : `${cats.size} fields`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant={compact ? "glass" : "subtle"} size="sm" className={cn("justify-between gap-1.5", compact ? "h-9" : "w-full")}>
          <span className="flex min-w-0 items-center gap-2">
            <SlidersHorizontal className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{label}</span>
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64" align="start" side={compact ? "bottom" : "right"}>
        <button
          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[0.875rem] font-medium hover:bg-[var(--fill)]"
          onClick={() => onCats(new Set(CATEGORIES.map((c) => c.id as CategoryId)))}
        >
          All fields
          {all && <Check className="size-4" />}
        </button>
        <div className="my-1 h-px bg-[var(--hairline)]" />
        {CATEGORIES.map((c) => {
          const on = cats.has(c.id as CategoryId);
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              role="menuitemcheckbox"
              aria-checked={on}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[0.875rem] hover:bg-[var(--fill)]"
              onClick={(e) => {
                const id = c.id as CategoryId;
                if (e.altKey || all) { onCats(new Set([id])); return; }
                const n = new Set(cats);
                if (n.has(id)) n.delete(id); else n.add(id);
                onCats(n.size ? n : new Set(CATEGORIES.map((x) => x.id as CategoryId)));
              }}
            >
              <Icon className="size-4 text-muted-foreground" />
              <span className="flex-1">{c.label}</span>
              {on && !all && <Check className="size-4" />}
            </button>
          );
        })}
        <p className="px-3 pt-2 pb-1 text-[0.75rem] text-muted-foreground">Pick one to focus; pick more to combine.</p>
      </PopoverContent>
    </Popover>
  );
}

export function AwardsFilter({ award, onAward, counts, compact }: { award: AwardFilterId; onAward: (a: AwardFilterId) => void; counts: Record<AwardFilterId, number>; compact?: boolean }) {
  const current = AWARD_FILTERS.find((a) => a.id === award)!;
  const on = award !== "all";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={on ? "default" : compact ? "glass" : "subtle"}
          size="sm"
          aria-label={`Awards: ${current.label}`}
          className={cn("gap-1.5", compact && "h-9")}
          title="Show only prize-winning work"
        >
          <Award className={cn("size-3.5", !on && "text-muted-foreground")} />
          {on ? (award === "any" ? "Prizes" : current.label.replace(" & Abel Prize", " & Abel")) : "Prizes"}
          {compact && <ChevronDown className="size-3.5 opacity-60" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start" side={compact ? "bottom" : "right"}>
        <p className="px-3 pt-1 pb-2 text-[0.75rem] text-muted-foreground">Work recognised with a Nobel Prize in the sciences, the Turing Award, the Fields Medal or the Abel Prize.</p>
        {AWARD_FILTERS.map((a, i) => (
          <div key={a.id}>
            {i === 1 && <div className="my-1 h-px bg-[var(--hairline)]" />}
            <button
              role="menuitemradio"
              aria-checked={award === a.id}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[0.875rem] hover:bg-[var(--fill)]"
              onClick={() => onAward(a.id)}
            >
              <span className="flex-1">{a.label}</span>
              <span className="text-[0.75rem] text-muted-foreground tabular">{fmtInt(counts[a.id])}</span>
              <Check className={cn("size-4", award !== a.id && "invisible")} />
            </button>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}

export function WomenToggle({ women, onWomen, count, compact }: { women: boolean; onWomen: (w: boolean) => void; count: number; compact?: boolean }) {
  if (!count) return null;
  return (
    <Button
      variant={women ? "default" : compact ? "glass" : "subtle"}
      size="sm"
      aria-pressed={women}
      aria-label="Show only women"
      title={`Show only the ${count} women credited in the atlas`}
      className={cn("gap-1.5", compact && "h-9")}
      onClick={() => onWomen(!women)}
    >
      <Venus className={cn("size-3.5", !women && "text-muted-foreground")} />
      Women
    </Button>
  );
}

export type LegendProps = Common;

export function LegendPanel({ onEmphasis, ...p }: Common & { emphasis: GroupId | null; onEmphasis: (g: GroupId | null) => void }) {
  const max = Math.max(1, ...Object.values(p.stats.perGroup));
  return (
    <motion.aside
      initial={{ x: -24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -24, opacity: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 38 }}
      // on a short screen it stops above the timeline and its list scrolls
      className="glass absolute top-[88px] left-4 z-10 flex max-h-[max(220px,calc(100dvh-260px))] w-[292px] flex-col rounded-3xl p-2 pt-3"
      aria-label="Heritage legend and filters"
    >
      <div className="flex shrink-0 items-baseline justify-between px-3 pb-1.5">
        <h2 className="text-[0.8125rem] font-semibold">Heritage</h2>
        <span className="text-[0.75rem] text-muted-foreground">people</span>
      </div>
      <ul onMouseLeave={() => onEmphasis(null)} className="thin-scroll -mx-1 min-h-0 overflow-y-auto px-1 pb-4 [mask-image:linear-gradient(to_bottom,#000_calc(100%-16px),transparent)]">
        {GROUPS.map((g) => {
          const on = p.groups.has(g.id);
          const n = p.stats.perGroup[g.id];
          return (
            <li key={g.id}>
              <button
                className={cn(
                  "group flex w-full items-center gap-2.5 rounded-xl px-3 py-[7px] text-left transition-colors hover:bg-[var(--fill)]",
                  !on && "opacity-40",
                )}
                aria-pressed={on}
                title={`${g.examples}\nClick to show or hide · ⌥-click to show only this group`}
                onMouseEnter={() => on && onEmphasis(g.id)}
                onFocus={() => on && onEmphasis(g.id)}
                onBlur={() => onEmphasis(null)}
                onClick={(e) => p.onToggle(g.id, e.altKey || e.metaKey)}
              >
                <span className="size-2.5 shrink-0 rounded-full shadow-[0_0_0_2px_var(--glass)]" style={{ background: `var(--g-${g.id})` }} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-baseline justify-between gap-2">
                    {/* a group with nobody in the current view reads as secondary, still there to switch off */}
                    <span className={cn("truncate text-[0.8125rem] leading-5", on && !n && "text-muted-foreground")}>{g.label}</span>
                    <span className="text-[0.75rem] text-muted-foreground tabular">{fmtInt(n)}</span>
                  </span>
                  <span className="mt-0.5 h-[3px] overflow-hidden rounded-full">
                    <span className="block h-full rounded-full bg-foreground/25 transition-[width] duration-500" style={{ width: `${(n / max) * 100}%` }} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="-mt-2.5 shrink-0 space-y-1.5 border-t border-[var(--hairline)] px-1 pt-2">
        <FieldsFilter cats={p.cats} onCats={p.onCats} />
        <div className="flex flex-wrap items-center gap-1.5">
          <AwardsFilter award={p.award} onAward={p.onAward} counts={p.awardCounts} />
          <WomenToggle women={p.women} onWomen={p.onWomen} count={p.womenCount} />
          {p.filtersActive && (
            <Button variant="ghost" size="sm" onClick={p.onReset} className="ml-auto gap-1.5 text-muted-foreground hover:text-foreground" title="Reset filters">
              <RotateCcw className="size-3.5" /> Reset
            </Button>
          )}
        </div>
      </div>
      <MadeBy className="mt-2 shrink-0 border-t border-[var(--hairline)] px-2 pt-2.5 pb-0.5 text-[0.75rem]" />
    </motion.aside>
  );
}

/** iPhone: the filters inside the sheet, as wrapping chips. */
export function SheetFilters(p: Common) {
  return (
    <div aria-label="Filters">
      <div className="flex flex-wrap gap-1.5">
        <FieldsFilter cats={p.cats} onCats={p.onCats} compact />
        <AwardsFilter award={p.award} onAward={p.onAward} counts={p.awardCounts} compact />
        <WomenToggle women={p.women} onWomen={p.onWomen} count={p.womenCount} compact />
        {p.filtersActive && (
          <Button variant="ghost" size="sm" onClick={p.onReset} className="h-9 gap-1.5 text-[var(--accent)]">
            <RotateCcw className="size-3.5" /> Reset
          </Button>
        )}
      </div>
      <div className="mt-4 mb-1.5 flex items-baseline justify-between">
        <h3 className="text-[0.9375rem] font-semibold">Heritage</h3>
        <span className="text-[0.75rem] text-muted-foreground">tap to show or hide</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {GROUPS.map((g) => {
          const on = p.groups.has(g.id);
          return (
            <button
              key={g.id}
              aria-pressed={on}
              onClick={() => p.onToggle(g.id, false)}
              className={cn("flex h-11 min-w-0 items-center gap-2 rounded-xl bg-[var(--fill)] px-3 text-left text-[0.8125rem] transition-opacity", !on && "opacity-40")}
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--g-${g.id})` }} />
              <span className={cn("min-w-0 flex-1 truncate", on && !p.stats.perGroup[g.id] && "text-muted-foreground")}>{g.short}</span>
              <span className="text-muted-foreground tabular">{fmtInt(p.stats.perGroup[g.id])}</span>
            </button>
          );
        })}
      </div>
      <MadeBy className="mt-4 text-[0.75rem]" />
    </div>
  );
}
