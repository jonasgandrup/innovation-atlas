"use client";
import type { Dot, Mode } from "@/lib/types";
import { Award } from "lucide-react";
import { GROUP_BY_ID, GROUPS, PRIZE_BY_ID } from "@/lib/taxonomy";
import { fmtInt, personAwards } from "@/lib/utils";

/** Where a dot sits in the current view, for naming a grouped circle. */
function placeOf(d: Dot, mode: Mode) {
  const p = mode === "heritage" ? d.person.heritage : mode === "birthplace" ? d.person.birthplace ?? d.person.heritage : d.innovation.location;
  return { place: p.place.replace(/\s*\(.*?\)/g, ""), country: p.country };
}

/** A grouped circle: how many people, where, and the heritage mix. */
function GroupCard({ dots, x, y, mode }: { dots: Dot[]; x: number; y: number; mode: Mode }) {
  const W = 260;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const left = x + 16 + W > vw - 8 ? x - 16 - W : x + 16;
  const top = Math.max(8, y - 20);
  const places = new Map<string, number>(), countries = new Map<string, number>();
  const groups = new Array(GROUPS.length).fill(0);
  for (const d of dots) {
    const { place, country } = placeOf(d, mode);
    places.set(place, (places.get(place) ?? 0) + 1);
    countries.set(country, (countries.get(country) ?? 0) + 1);
    groups[d.groupOrder]++;
  }
  const top1 = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
  const pl = top1(places), co = top1(countries);
  // one place, or the country most of them share, or simply the leading country
  const title = pl.length === 1 ? pl[0][0] : co.length === 1 ? co[0][0] : `${co[0][0]} and nearby`;
  const sub = mode === "heritage" ? "heritage" : mode === "birthplace" ? "born here" : "worked here";
  return (
    <div className="glass-strong pointer-events-none absolute z-40 rounded-2xl px-3.5 py-3 shadow-xl" style={{ left, top, width: W }} role="tooltip">
      <div className="text-[0.9375rem] leading-snug font-semibold">{title}</div>
      <div className="text-[0.8125rem] text-muted-foreground tabular">{fmtInt(dots.length)} people · {sub}</div>
      <div className="mt-2 flex h-1.5 overflow-hidden rounded-full">
        {groups.map((n, i) => n > 0 && <span key={i} style={{ flex: n, background: `var(--g-${GROUPS[i].id})` }} />)}
      </div>
      <ul className="mt-2 space-y-0.5">
        {groups
          .map((n, i) => [n, i] as const)
          .filter(([n]) => n > 0)
          .sort((a, b) => b[0] - a[0])
          .slice(0, 3)
          .map(([n, i]) => (
            <li key={i} className="flex items-center gap-1.5 text-[0.75rem]">
              <span className="size-2 rounded-full" style={{ background: `var(--g-${GROUPS[i].id})` }} />
              <span className="flex-1 truncate">{GROUPS[i].label}</span>
              <span className="text-muted-foreground tabular">{fmtInt(n)}</span>
            </li>
          ))}
      </ul>
      <div className="mt-2 text-[0.75rem] text-muted-foreground">Click to zoom in</div>
    </div>
  );
}

export function HoverCard({ dot, group, x, y, mode }: { dot: Dot; group?: Dot[]; x: number; y: number; mode: Mode }) {
  if (group) return <GroupCard dots={group} x={x} y={y} mode={mode} />;
  const { innovation: inv, person: p } = dot;
  const g = GROUP_BY_ID[p.group];
  const W = 280;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const left = x + 16 + W > vw - 8 ? x - 16 - W : x + 16;
  const top = Math.max(8, y - 20);
  const where =
    mode === "heritage" ? `Heritage · ${p.heritage.precision === "city" ? p.heritage.place : p.heritage.place === p.heritage.country ? p.heritage.country : `${p.heritage.place}`}`
    : mode === "birthplace" ? `Born · ${p.birthplace ? p.birthplace.place : "unknown"}`
    : `Made · ${inv.location.place}`;
  return (
    <div className="glass-strong pointer-events-none absolute z-40 rounded-2xl px-3.5 py-3 shadow-xl" style={{ left, top, width: W }} role="tooltip">
      <div className="flex items-center gap-1.5 text-[0.75rem] text-muted-foreground">
        <span className="size-2 rounded-full" style={{ background: `var(--g-${g.id})` }} />
        <span className="truncate">{p.ethnicity}</span>
      </div>
      <div className="mt-1 text-[0.9375rem] leading-snug font-semibold">{inv.title}</div>
      <div className="mt-0.5 text-[0.8125rem] text-muted-foreground">
        <span className="tabular">{inv.yearLabel}</span> · {p.name}
      </div>
      <div className="mt-1.5 text-[0.75rem] text-muted-foreground">{where}</div>
      {(() => {
        const won = personAwards(inv, p.name);
        const a = won[0] ?? inv.awards?.[0];
        if (!a) return null;
        return (
          <div className="mt-1.5 flex items-center gap-1.5 text-[0.75rem] font-medium">
            <Award className="size-3.5" aria-hidden />
            {won.length ? "" : "Work recognised with the "}{PRIZE_BY_ID[a.prize]?.label} {a.year}
          </div>
        );
      })()}
    </div>
  );
}
