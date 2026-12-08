"use client";
import { useMemo } from "react";
import type { AtlasData } from "@/lib/data";
import { anniversaries, highlights, thisWeek } from "@/lib/anniversaries";
import { imageUrl, isPhoto, type Images } from "@/lib/images";
import { CATEGORY_BY_ID } from "@/lib/taxonomy";
import { ItemMenu } from "./item-menu";

/** The anniversaries shown on the home sheet and in empty search, worked out once; with `images`, ones with a picture first. */
export function useThisYear(data: AtlasData, k: number, images?: Images | null) {
  return useMemo(() => {
    const year = new Date().getFullYear();
    const all = anniversaries(data.innovations, year, images ? (i) => (i.wiki && images[i.wiki] ? 3 : 0) : undefined);
    return { year, all, picks: highlights(all, k), week: thisWeek(data.innovations).slice(0, 4) };
  }, [data, k, images]);
}

/** iPhone home sheet: what happened 25, 50, 100 … years ago this year, in wide cards side by side. */
export function ThisYearCarousel({ data, images, onSelect }: { data: AtlasData; images: Images | null; onSelect: (id: string) => void }) {
  const { year, picks } = useThisYear(data, 8, images);
  if (!picks.length) return null;
  return (
    <section aria-label="This year in history">
      <h3 className="text-[1.0625rem] font-semibold">This year in history</h3>
      <p className="text-[0.8125rem] text-muted-foreground">{year} marks these anniversaries</p>
      <div className="-mx-4 mt-2 flex snap-x gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1 scrollbar-none" data-no-sheet-drag>
        {picks.map(({ years, inv }) => {
          const img = inv.wiki ? images?.[inv.wiki] : undefined;
          const Icon = CATEGORY_BY_ID[inv.category]?.icon;
          return (
            <ItemMenu key={inv.id} item={{ kind: "inv", id: inv.id }} title={inv.title}>
            <button
              onClick={() => onSelect(inv.id)}
              className="flex w-[264px] shrink-0 snap-start items-center gap-3 rounded-2xl bg-[var(--fill)] p-2 pr-3 text-left outline-none active:scale-[0.98] focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="grid size-[60px] shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--fill-strong)]">
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnail
                  <img src={imageUrl(img, 60)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.hidden = true)} className={isPhoto(img) ? "size-full object-cover" : "size-full bg-white object-contain p-1"} />
                ) : (
                  Icon && <Icon className="size-5 text-muted-foreground" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.75rem] font-semibold tracking-wide text-[var(--accent)] uppercase tabular">{years} years ago</span>
                <span className="mt-0.5 line-clamp-2 text-[0.9375rem] leading-snug font-medium">{inv.title}</span>
                <span className="block text-[0.8125rem] text-muted-foreground tabular">{inv.year}</span>
              </span>
            </button>
            </ItemMenu>
          );
        })}
      </div>
    </section>
  );
}
