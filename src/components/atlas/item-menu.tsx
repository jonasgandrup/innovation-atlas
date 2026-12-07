"use client";
import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import { Bookmark, Link2, MapPin, Maximize2, Pencil, Play, Plus, Shuffle, SquareArrowOutUpRight, Trash2, User } from "lucide-react";
import { SAVED_ID, createGuide, deleteGuide, inGuide, toggleItem, useLibrary, type ItemRef } from "@/lib/library";
import type { Tour } from "@/lib/tours";
import {
  ContextMenu, ContextMenuCheckboxItem, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator,
  ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { copyText } from "./share-popover";
import { useAnnounce } from "./announce";

// Right-click on a Mac, long-press on iPhone: the things you'd do with an innovation, person, place or tour,
// without opening it first. The atlas provides the actions; anything that names an item can offer the menu.

export type MenuActions = {
  open: (item: ItemRef) => void;
  link: (item: ItemRef) => string;
  /** Where on the map: the innovation's place, or a person's birthplace. */
  place?: (item: ItemRef) => string | null;
  edit: (id: string) => void;
  tourLink: (t: Tour) => string;
};
const Ctx = createContext<MenuActions | null>(null);
export const MenuProvider = Ctx.Provider;

const openLabel = { inv: "Open", person: "Open person", place: "Open place" } as const;

/** The rows for one item: open it, save it, copy its link, show where it is. */
export function ItemMenuItems({ item, title, extra }: { item: ItemRef; title: string; extra?: ReactNode }) {
  const a = useContext(Ctx);
  const lib = useLibrary();
  const { toast } = useAnnounce();
  if (!a) return null;
  const where = a.place?.(item) ?? null;
  const saved = lib.guides.find((g) => g.id === SAVED_ID);
  const others = lib.guides.filter((g) => g.id !== SAVED_ID);
  const toggle = (id: string, name: string) => {
    const g = lib.guides.find((x) => x.id === id);
    const was = !!g && inGuide(g, item);
    toggleItem(id, item);
    toast(was ? `Removed from ${name}` : `Added to ${name}`);
  };
  return (
    <>
      <ContextMenuLabel>{title}</ContextMenuLabel>
      <ContextMenuItem onSelect={() => a.open(item)} icon={item.kind === "person" ? <User /> : item.kind === "place" ? <MapPin /> : <SquareArrowOutUpRight />}>
        {openLabel[item.kind]}
      </ContextMenuItem>
      {where && (
        <ContextMenuItem onSelect={() => a.open({ kind: "place", id: where })} icon={<MapPin />}>
          Show place
        </ContextMenuItem>
      )}
      {extra}
      <ContextMenuSeparator />
      {saved && (
        <ContextMenuItem onSelect={() => toggle(SAVED_ID, "Saved")} icon={<Bookmark className={inGuide(saved, item) ? "fill-current" : undefined} />}>
          {inGuide(saved, item) ? "Remove from Saved" : "Save"}
        </ContextMenuItem>
      )}
      <ContextMenuSub>
        <ContextMenuSubTrigger>Add to tour</ContextMenuSubTrigger>
        <ContextMenuSubContent>
          {others.map((g) => (
            <ContextMenuCheckboxItem key={g.id} checked={inGuide(g, item)} onSelect={(e) => { e.preventDefault(); toggle(g.id, g.title); }}>
              {g.title}
            </ContextMenuCheckboxItem>
          ))}
          {others.length > 0 && <ContextMenuSeparator />}
          <ContextMenuItem
            icon={<Plus />}
            onSelect={() => {
              const id = createGuide("New tour", [{ ...item, text: "" }]);
              a.edit(id);
            }}
          >
            New tour…
          </ContextMenuItem>
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuItem
        icon={<Link2 />}
        onSelect={() => copyText(a.link(item)).then((ok) => toast(ok ? "Link copied" : "Couldn’t copy the link"))}
      >
        Copy link
      </ContextMenuItem>
    </>
  );
}

/** Gives its child (a row, a tile, a result) a context menu for the item it names. */
export function ItemMenu({ item, title, children }: { item: ItemRef; title: string; children: ReactElement }) {
  const a = useContext(Ctx);
  if (!a) return children;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ItemMenuItems item={item} title={title} />
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** A tour's menu: play, edit (yours), copy link, delete (yours). */
export function TourMenu({ tour, onStart, children }: { tour: Tour; onStart: (t: Tour) => void; children: ReactElement }) {
  const a = useContext(Ctx);
  const { toast } = useAnnounce();
  if (!a) return children;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuLabel>{tour.title}</ContextMenuLabel>
        <ContextMenuItem onSelect={() => onStart(tour)} icon={<Play />}>Play tour</ContextMenuItem>
        {tour.mine && <ContextMenuItem onSelect={() => a.edit(tour.id)} icon={<Pencil />}>Edit</ContextMenuItem>}
        <ContextMenuItem icon={<Link2 />} onSelect={() => copyText(a.tourLink(tour)).then((ok) => toast(ok ? "Link copied" : "Couldn’t copy the link"))}>
          Copy link
        </ContextMenuItem>
        {tour.mine && tour.id !== SAVED_ID && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem destructive icon={<Trash2 />} onSelect={() => { deleteGuide(tour.id); toast(`Deleted ${tour.title}`); }}>
              Delete tour
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** Right-click on empty map: the view itself. */
export function MapMenuItems({ onSurprise, onFit, link }: { onSurprise: () => void; onFit: () => void; link: () => string }) {
  const { toast } = useAnnounce();
  return (
    <>
      <ContextMenuItem onSelect={onSurprise} icon={<Shuffle />}>Surprise me</ContextMenuItem>
      <ContextMenuItem onSelect={onFit} icon={<Maximize2 />}>Show the whole world</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem icon={<Link2 />} onSelect={() => copyText(link()).then((ok) => toast(ok ? "Link to this view copied" : "Couldn’t copy the link"))}>
        Copy link to this view
      </ContextMenuItem>
    </>
  );
}
