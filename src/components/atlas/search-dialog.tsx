"use client";
import { useMemo, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { Innovation } from "@/lib/types";
import { Award } from "lucide-react";
import { CATEGORY_BY_ID, PRIZE_BY_ID } from "@/lib/taxonomy";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { fmtYearShort } from "@/lib/utils";

const yearCell = fmtYearShort;

export function SearchDialog({
  open, onOpenChange, innovations, onSelect,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  innovations: Innovation[];
  onSelect: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const index = useMemo(
    () =>
      innovations.map((inv) => ({
        inv,
        hay: [inv.title, inv.category, inv.location.place, inv.location.country, ...inv.people.flatMap((p) => [p.name, p.ethnicity, p.heritage.country, p.heritage.place, p.birthplace?.place ?? "", p.birthplace?.country ?? ""]), ...(inv.awards ?? []).flatMap((a) => [PRIZE_BY_ID[a.prize]?.label ?? "", `prize ${a.year}`])]
          .join(" ")
          .toLowerCase(),
      })),
    [innovations],
  );
  const results = useMemo(() => {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return index.slice(-40).reverse().map((r) => r.inv);
    const scored: { inv: Innovation; s: number }[] = [];
    for (const r of index) {
      if (!terms.every((t) => r.hay.includes(t))) continue;
      const title = r.inv.title.toLowerCase();
      const s = (title.startsWith(terms[0]) ? 3 : 0) + (title.includes(terms.join(" ")) ? 2 : 0) + (r.inv.people.some((p) => p.name.toLowerCase().includes(terms.join(" "))) ? 2 : 0);
      scored.push({ inv: r.inv, s });
    }
    return scored.sort((a, b) => b.s - a.s || a.inv.year - b.inv.year).slice(0, 80).map((r) => r.inv);
  }, [q, index]);

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setQ(""); }}>
      <DialogContent showClose={false} className="top-[12vh] max-w-xl translate-y-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Search innovations</DialogTitle>
        <DialogPrimitive.Description className="sr-only">Search by innovation, person, ethnicity or place</DialogPrimitive.Description>
        <Command shouldFilter={false} loop>
          <CommandInput value={q} onValueChange={setQ} placeholder="Search inventions, people, heritage, places, prizes…" autoFocus />
          <CommandList>
            <CommandEmpty>No matches for “{q}”.</CommandEmpty>
            <CommandGroup heading={q ? (results.length === 80 ? "80+ results" : results.length === 1 ? "1 result" : `${results.length} results`) : "Most recent"}>
              {results.map((inv) => {
                const Icon = CATEGORY_BY_ID[inv.category]?.icon;
                return (
                  <CommandItem key={inv.id} value={inv.id} onSelect={() => onSelect(inv.id)}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--fill)]">{Icon && <Icon className="size-4 text-muted-foreground" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 truncate font-medium">
                        <span className="truncate">{inv.title}</span>
                        {inv.awards?.length ? <Award className="size-3.5 shrink-0 text-muted-foreground" aria-label="Prize-winning" /> : null}
                      </span>
                      <span className="flex items-center gap-1.5 truncate text-[13px] text-muted-foreground">
                        <span className="flex shrink-0 -space-x-0.5">
                          {inv.people.slice(0, 3).map((p, i) => (
                            <span key={i} className="size-2 rounded-full" style={{ background: `var(--g-${p.group})` }} />
                          ))}
                        </span>
                        <span className="truncate">{inv.people.map((p) => p.name).join(", ")} · {inv.people.map((p) => p.ethnicity).filter((v, i, a) => a.indexOf(v) === i).join(", ")}</span>
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] text-muted-foreground tabular">{yearCell(inv.year)}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
