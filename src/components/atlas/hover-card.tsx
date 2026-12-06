"use client";
import type { Dot, Mode } from "@/lib/types";
import { Award } from "lucide-react";
import { GROUP_BY_ID, PRIZE_BY_ID } from "@/lib/taxonomy";
import { personAwards } from "@/lib/utils";

export function HoverCard({ dot, x, y, mode }: { dot: Dot; x: number; y: number; mode: Mode }) {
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
      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <span className="size-2 rounded-full" style={{ background: `var(--g-${g.id})` }} />
        <span className="truncate">{p.ethnicity}</span>
      </div>
      <div className="mt-1 text-[15px] leading-snug font-semibold">{inv.title}</div>
      <div className="mt-0.5 text-[13px] text-muted-foreground">
        <span className="tabular">{inv.yearLabel}</span> · {p.name}
      </div>
      <div className="mt-1.5 text-[12px] text-muted-foreground">{where}</div>
      {(() => {
        const won = personAwards(inv, p.name);
        const a = won[0] ?? inv.awards?.[0];
        if (!a) return null;
        return (
          <div className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium">
            <Award className="size-3.5" aria-hidden />
            {won.length ? "" : "Work recognised with the "}{PRIZE_BY_ID[a.prize]?.label} {a.year}
          </div>
        );
      })()}
    </div>
  );
}
