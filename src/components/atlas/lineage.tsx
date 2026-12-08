"use client";
import { useState } from "react";
import { ChevronRight, Scale, Split } from "lucide-react";
import type { AtlasData } from "@/lib/data";
import type { Innovation } from "@/lib/types";
import { fmtInt, fmtYearShort, joinNames } from "@/lib/utils";
import { ItemMenu } from "./item-menu";

const SHOW = 4;

/** How the credit for a work is shared or argued over: found independently, or disputed. */
export function CreditNotes({ inv, data, onSelect }: { inv: Innovation; data: AtlasData; onSelect: (id: string) => void }) {
  if (!inv.credit?.length) return null;
  return (
    <div className="mt-5 space-y-2.5">
      {inv.credit.map((c, i) => {
        const others = (c.with ?? []).map((id) => data.byId.get(id)).filter((o): o is Innovation => !!o).sort((a, b) => a.year - b.year);
        const Icon = c.kind === "independent" ? Split : Scale;
        return (
          <section key={i} className="rounded-2xl bg-[var(--fill)] px-4 py-3.5" aria-label={c.kind === "independent" ? "Found independently" : "Credit disputed"}>
            <h3 className="flex items-center gap-2 text-[0.875rem] font-semibold">
              <Icon className="size-4 shrink-0 text-[var(--accent)]" aria-hidden />
              {c.kind === "independent" ? "Found independently" : "Credit disputed"}
            </h3>
            <p className="mt-1 text-[0.8125rem] leading-relaxed text-foreground/80">{c.note}</p>
            {others.length > 0 && (
              <ul className="-mx-2 mt-1.5">
                {others.map((o) => (
                  <li key={o.id}>
                    <ItemMenu item={{ kind: "inv", id: o.id }} title={o.title}>
                      <button onClick={() => onSelect(o.id)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--fill-strong)]">
                        <span className="w-12 shrink-0 text-right text-[0.75rem] text-muted-foreground tabular">{fmtYearShort(o.year)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.8125rem] font-medium">{o.title}</span>
                          <span className="block truncate text-[0.75rem] text-muted-foreground">{joinNames(o.people.map((p) => p.name))}</span>
                        </span>
                        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden />
                      </button>
                    </ItemMenu>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function LinkList({ title, links, data, onSelect }: { title: string; links: { id: string; note: string }[]; data: AtlasData; onSelect: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const rows = links
    .map((l) => ({ inv: data.byId.get(l.id), note: l.note }))
    .filter((r): r is { inv: Innovation; note: string } => !!r.inv)
    .sort((a, b) => a.inv.year - b.inv.year);
  if (!rows.length) return null;
  return (
    <>
      <h3 className="mt-8 mb-1 text-[1.1875rem] font-semibold tracking-[-0.02em]">
        {title} <span className="font-normal text-muted-foreground tabular">{fmtInt(rows.length)}</span>
      </h3>
      <ul className="-mx-2">
        {(all ? rows : rows.slice(0, SHOW)).map(({ inv, note }) => (
          <li key={inv.id} className="border-t border-[var(--hairline)] first:border-t-0">
            <ItemMenu item={{ kind: "inv", id: inv.id }} title={inv.title}>
              <button onClick={() => onSelect(inv.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-[var(--fill)]">
                <span className="w-14 shrink-0 self-start pt-px text-right text-[0.8125rem] text-muted-foreground tabular">{fmtYearShort(inv.year)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.9375rem] leading-snug font-medium">{inv.title}</span>
                  {note && <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{note}</span>}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
              </button>
            </ItemMenu>
          </li>
        ))}
      </ul>
      {rows.length > SHOW && (
        <button onClick={() => setAll((v) => !v)} className="mt-1 text-[0.875rem] font-medium text-[var(--accent)] hover:underline">
          {all ? "Show fewer" : `Show all ${fmtInt(rows.length)}`}
        </button>
      )}
    </>
  );
}

/** What a work built on, and what was later built on it, as far as the atlas records. */
export function Lineage({ inv, data, onSelect }: { inv: Innovation; data: AtlasData; onSelect: (id: string) => void }) {
  return (
    <>
      <LinkList title="Built on" links={inv.builtOn ?? []} data={data} onSelect={onSelect} />
      <LinkList title="Led to" links={data.ledTo.get(inv.id) ?? []} data={data} onSelect={onSelect} />
    </>
  );
}
