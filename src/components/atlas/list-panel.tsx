"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Award, X } from "lucide-react";
import type { Innovation } from "@/lib/types";
import { ERAS, CATEGORY_BY_ID } from "@/lib/taxonomy";
import { cn, fmtInt, fmtYearShort } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ItemMenu } from "./item-menu";

const yearCell = fmtYearShort;

/** Every innovation in the current view, by era. In the side panel, or at the bottom of the iPhone sheet. */
export function ListBody({
  items, selectedId, onClose, onSelect, embedded = false,
}: {
  items: Innovation[];
  selectedId: string | null;
  onClose?: () => void;
  onSelect: (id: string) => void;
  /** Inside a parent that scrolls (the iPhone sheet): no own scroller, and rows render in batches. */
  embedded?: boolean;
}) {
  // long lists render in batches as they scroll into view
  const [limit, setLimit] = useState(embedded ? 120 : Infinity);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !embedded) return;
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) setLimit((l) => l + 200); });
    io.observe(el);
    return () => io.disconnect();
  }, [embedded]);
  const sections = useMemo(() => {
    const eras = ERAS.filter((e) => e.id !== "all");
    const all = eras.map((e) => ({ era: e, rows: items.filter((i) => i.year >= e.from && i.year <= e.to) }));
    const before = all.map((_, j) => all.slice(0, j).reduce((n, x) => n + x.rows.length, 0));
    return all
      .map((x, j) => ({ era: x.era, rows: x.rows.slice(0, Math.max(0, limit - before[j])), total: x.rows.length }))
      .filter((x) => x.rows.length);
  }, [items, limit]);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    scroller.current?.querySelector(`[data-id="${CSS.escape(selectedId)}"]`)?.scrollIntoView({ block: "center" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className={cn("flex items-center justify-between gap-3 pb-3", embedded ? "px-5 pt-2" : "px-5 pt-4")}>
        <div>
          <h2 className="text-[1.0625rem] font-semibold tracking-tight">Innovations</h2>
          <p className="text-[0.75rem] text-muted-foreground tabular">{fmtInt(items.length)} in the current view, oldest first</p>
        </div>
        {onClose && (
          <Button variant="subtle" size="icon-sm" onClick={onClose} aria-label="Close list">
            <X className="size-4" />
          </Button>
        )}
      </div>
      <div ref={scroller} className={cn("px-2 pb-4", !embedded && "thin-scroll flex-1 overflow-y-auto overscroll-contain")}>
        {items.length === 0 && <p className="px-4 py-10 text-center text-[0.875rem] text-muted-foreground">Nothing matches these filters. Widen the time range or reset filters.</p>}
        {sections.map(({ era, rows, total }) => (
          <section key={era.id}>
            <h3 className={cn("sticky top-0 z-[1] px-3 pt-3 pb-1.5 text-[0.75rem] font-semibold text-muted-foreground backdrop-blur-md", embedded ? "bg-[var(--sheet)]" : "bg-[var(--glass-strong)]")}>
              {era.label} <span className="font-normal tabular">· {fmtInt(total)}</span>
            </h3>
            <ul>
              {rows.map((inv) => {
                const Icon = CATEGORY_BY_ID[inv.category]?.icon;
                return (
                  <li key={inv.id} data-id={inv.id}>
                    <ItemMenu item={{ kind: "inv", id: inv.id }} title={inv.title}>
                    <button
                      onClick={() => onSelect(inv.id)}
                      className={cn("flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[var(--fill)]", selectedId === inv.id && "bg-[var(--fill-strong)]")}
                    >
                      <span className="w-[76px] shrink-0 pt-px text-right text-[0.75rem] leading-snug text-muted-foreground tabular [text-wrap:balance]">{yearCell(inv.year)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[0.875rem] leading-snug font-medium">
                          {Icon && <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                          <span className="truncate">{inv.title}</span>
                          {inv.awards?.length ? <Award className="size-3.5 shrink-0 text-muted-foreground" aria-label="Prize-winning" /> : null}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[0.75rem] text-muted-foreground">
                          <span className="flex shrink-0 -space-x-0.5">
                            {inv.people.slice(0, 4).map((p, i) => (
                              <span key={i} className="size-2 rounded-full shadow-[0_0_0_1px_var(--glass-strong)]" style={{ background: `var(--g-${p.group})` }} />
                            ))}
                          </span>
                          <span className="truncate">
                            {inv.people.map((p) => p.name).join(", ")} · {inv.people[0].ethnicity}
                          </span>
                        </span>
                      </span>
                    </button>
                    </ItemMenu>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {embedded && limit < items.length && <div ref={sentinel} className="h-10" />}
      </div>
    </>
  );
}
