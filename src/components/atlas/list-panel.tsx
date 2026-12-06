"use client";
import { useEffect, useMemo, useRef } from "react";
import { motion } from "motion/react";
import { Award, X } from "lucide-react";
import type { Innovation } from "@/lib/types";
import { ERAS, CATEGORY_BY_ID } from "@/lib/taxonomy";
import { cn, fmtInt, fmtYearShort } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const yearCell = fmtYearShort;

export function ListPanel({
  items, isMobile, selectedId, onClose, onSelect,
}: {
  items: Innovation[];
  isMobile: boolean;
  selectedId: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const sections = useMemo(() => {
    const eras = ERAS.filter((e) => e.id !== "all");
    return eras
      .map((e) => ({ era: e, rows: items.filter((i) => i.year >= e.from && i.year <= e.to) }))
      .filter((s) => s.rows.length);
  }, [items]);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    scroller.current?.querySelector(`[data-id="${CSS.escape(selectedId)}"]`)?.scrollIntoView({ block: "center" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const motionProps = isMobile
    ? { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } }
    : { initial: { x: 40, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: 40, opacity: 0 } };

  return (
    <motion.aside
      {...motionProps}
      transition={{ type: "spring", stiffness: 380, damping: 36 }}
      aria-label="List of innovations"
      className={cn(
        "glass-strong absolute z-30 flex flex-col overflow-hidden",
        isMobile ? "inset-x-0 bottom-0 h-[56vh] rounded-t-[28px] pb-[env(safe-area-inset-bottom)]" : "top-[88px] right-4 bottom-4 w-[420px] rounded-[28px]",
      )}
    >
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight">Innovations</h2>
          <p className="text-[12px] text-muted-foreground tabular">{fmtInt(items.length)} in the current view, oldest first</p>
        </div>
        <Button variant="subtle" size="icon-sm" onClick={onClose} aria-label="Close list">
          <X className="size-4" />
        </Button>
      </div>
      <div ref={scroller} className="thin-scroll flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        {items.length === 0 && <p className="px-4 py-10 text-center text-[14px] text-muted-foreground">Nothing matches these filters. Widen the time range or reset filters.</p>}
        {sections.map(({ era, rows }) => (
          <section key={era.id}>
            <h3 className="sticky top-0 z-[1] bg-[var(--glass-strong)] px-3 pt-3 pb-1.5 text-[12px] font-semibold text-muted-foreground backdrop-blur-md">
              {era.label} <span className="font-normal tabular">· {fmtInt(rows.length)}</span>
            </h3>
            <ul>
              {rows.map((inv) => {
                const Icon = CATEGORY_BY_ID[inv.category]?.icon;
                return (
                  <li key={inv.id} data-id={inv.id}>
                    <button
                      onClick={() => onSelect(inv.id)}
                      className={cn("flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[var(--fill)]", selectedId === inv.id && "bg-[var(--fill-strong)]")}
                    >
                      <span className="w-[68px] shrink-0 pt-px text-right text-[12px] text-muted-foreground tabular">{yearCell(inv.year)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[14px] leading-snug font-medium">
                          {Icon && <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                          <span className="truncate">{inv.title}</span>
                          {inv.awards?.length ? <Award className="size-3.5 shrink-0 text-muted-foreground" aria-label="Prize-winning" /> : null}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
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
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </motion.aside>
  );
}
