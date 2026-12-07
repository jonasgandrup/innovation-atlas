"use client";
import { useState, type ReactNode } from "react";
import { Bookmark, Check, ChevronDown, ChevronUp, Minus, Play, Plus, Route, Trash2 } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { AtlasData } from "@/lib/data";
import { SAVED_ID, createGuide, deleteGuide, editGuide, guideTour, inGuide, toggleItem, useLibrary, type Guide, type ItemRef } from "@/lib/library";
import type { Tour } from "@/lib/tours";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SharePopover } from "./share-popover";
import { stopTitle, stopsOf } from "./tour";

/**
 * Save an innovation, person or place, as "Add to Guide" in Maps: tick "Saved" or any tour of yours, or start a
 * new tour with it.
 */
export function SaveButton({
  item, title, variant = "glass", size = "icon-sm", side = "bottom", align = "end", trigger,
}: {
  item: ItemRef;
  title: string;
  variant?: "glass" | "ghost" | "subtle";
  size?: "icon" | "icon-sm";
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  /** Replaces the default bookmark button; told whether the item is saved anywhere. */
  trigger?: (saved: boolean) => ReactNode;
}) {
  const lib = useLibrary();
  const [naming, setNaming] = useState<string | null>(null);
  const saved = lib.guides.some((g) => inGuide(g, item));
  return (
    <Popover onOpenChange={(o) => !o && setNaming(null)}>
      <PopoverTrigger asChild>
        {trigger ? (
          trigger(saved)
        ) : (
          <Button variant={variant} size={size} aria-label={saved ? `Saved: ${title}` : `Save ${title}`} title={saved ? "Saved" : "Save"}>
            <Bookmark className={cn("size-4", saved && "fill-current text-[var(--accent)]")} />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent side={side} align={align} className="w-[264px]">
        <p className="px-2.5 pt-1.5 pb-1 text-[12px] font-semibold text-muted-foreground">Save to</p>
        {lib.guides.map((g) => {
          const on = inGuide(g, item);
          return (
            <button
              key={g.id}
              onClick={() => toggleItem(g.id, item)}
              aria-pressed={on}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[14px] outline-none hover:bg-[var(--fill)] focus-visible:bg-[var(--fill)]"
            >
              {g.id === SAVED_ID ? <Bookmark className="size-4 shrink-0 text-[var(--accent)]" /> : <Route className="size-4 shrink-0 text-[var(--accent)]" />}
              <span className="min-w-0 flex-1 truncate font-medium">{g.title}</span>
              <span className="text-[12px] text-muted-foreground tabular">{g.stops.length || ""}</span>
              <Check className={cn("size-4 shrink-0 text-[var(--accent)]", !on && "invisible")} />
            </button>
          );
        })}
        <div className="my-1 h-px bg-[var(--hairline)]" />
        {naming === null ? (
          <button
            onClick={() => setNaming("")}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[14px] font-medium text-[var(--accent)] outline-none hover:bg-[var(--fill)] focus-visible:bg-[var(--fill)]"
          >
            <Plus className="size-4 shrink-0" /> New tour…
          </button>
        ) : (
          <form
            className="flex items-center gap-1.5 p-1"
            onSubmit={(e) => {
              e.preventDefault();
              createGuide(naming, [{ ...item, text: "" }]);
              setNaming(null);
            }}
          >
            <input
              autoFocus
              value={naming}
              onChange={(e) => setNaming(e.target.value)}
              placeholder="Name your tour"
              aria-label="Name of the new tour"
              maxLength={80}
              className="h-8 min-w-0 flex-1 rounded-lg bg-[var(--fill)] px-2.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
            <Button type="submit" size="sm" className="h-8 rounded-lg bg-[var(--accent)] px-3 text-white hover:bg-[var(--accent)]/90">
              Create
            </Button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Edit a tour of yours: its name and line, a note at each stop, the order, and what's in it. */
export function GuideEditor({
  id, onClose, data, onPlay, shareUrl,
}: {
  id: string | null;
  onClose: () => void;
  data: AtlasData;
  onPlay: (t: Tour) => void;
  shareUrl: (g: Guide) => string;
}) {
  const lib = useLibrary();
  const g = id ? lib.guides.find((x) => x.id === id) : undefined;
  const [confirm, setConfirm] = useState(false);
  const isSaved = g?.id === SAVED_ID;
  const move = (i: number, d: number) => {
    if (!g) return;
    const stops = [...g.stops];
    const [s] = stops.splice(i, 1);
    stops.splice(i + d, 0, s);
    editGuide(g.id, { stops });
  };
  const tour = g ? guideTour(g) : null;
  return (
    <Dialog open={!!g} onOpenChange={(o) => { if (!o) { onClose(); setConfirm(false); } }}>
      <DialogContent
        className="flex max-h-[88vh] max-w-[560px] flex-col gap-0 overflow-hidden p-0"
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
      >
        {g && tour && (
          <>
            <div className="px-6 pt-6 pb-3">
              <DialogPrimitive.Description className="text-[13px] font-semibold text-[var(--accent)]">{isSaved ? "Your saved items" : "Your tour"}</DialogPrimitive.Description>
              {isSaved ? (
                <DialogPrimitive.Title className="mt-1 font-display text-[26px] leading-tight font-bold tracking-[-0.025em]">Saved</DialogPrimitive.Title>
              ) : (
                <>
                  <DialogPrimitive.Title className="sr-only">Edit {g.title}</DialogPrimitive.Title>
                  <input
                    value={g.title}
                    onChange={(e) => editGuide(g.id, { title: e.target.value })}
                    aria-label="Tour name"
                    maxLength={80}
                    className="mt-1 w-full rounded-lg bg-transparent font-display text-[26px] leading-tight font-bold tracking-[-0.025em] outline-none focus-visible:bg-[var(--fill)]"
                  />
                  <input
                    value={g.blurb}
                    onChange={(e) => editGuide(g.id, { blurb: e.target.value })}
                    placeholder="A line about this tour"
                    aria-label="A line about this tour"
                    maxLength={200}
                    className="mt-1 w-full rounded-lg bg-transparent text-[15px] text-muted-foreground outline-none placeholder:text-muted-foreground/60 focus-visible:bg-[var(--fill)]"
                  />
                </>
              )}
            </div>
            <ol className="thin-scroll min-h-0 flex-1 overflow-y-auto border-y border-[var(--hairline)] px-4 py-2">
              {g.stops.length === 0 && (
                <li className="px-2 py-8 text-center text-[14px] text-muted-foreground">
                  Nothing here yet. Tap the bookmark on any innovation, person or place to add it.
                </li>
              )}
              {tour.stops.map((st, i) => {
                const ok = stopsOf({ ...tour, stops: [st] }, data).length > 0;
                const { title, sub } = ok ? stopTitle(st, data) : { title: "No longer in the atlas", sub: "" };
                return (
                  <li key={`${g.stops[i].kind}:${g.stops[i].id}`} className="flex gap-3 border-b border-[var(--hairline)] py-3 last:border-0">
                    {/* as a list in edit mode on iPhone: the red minus removes, the chevrons reorder */}
                    <button
                      onClick={() => editGuide(g.id, { stops: g.stops.filter((_, j) => j !== i) })}
                      aria-label={`Remove ${title}`}
                      title="Remove"
                      className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#ff3b30] text-white outline-none hover:bg-[#e0342b] focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-[#ff453a]"
                    >
                      <Minus className="size-3.5" strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold">{title}</p>
                      {sub && <p className="truncate text-[13px] text-muted-foreground">{sub}</p>}
                      {!isSaved && (
                        <textarea
                          value={g.stops[i].text}
                          onChange={(e) => editGuide(g.id, { stops: g.stops.map((s, j) => (j === i ? { ...s, text: e.target.value } : s)) })}
                          placeholder="Add a note for this stop"
                          aria-label={`Note for ${title}`}
                          rows={2}
                          maxLength={600}
                          className="mt-2 w-full resize-none rounded-xl bg-[var(--fill)] px-3 py-2 text-[14px] leading-snug outline-none [field-sizing:content] placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring/50"
                        />
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col text-muted-foreground">
                      <Button variant="ghost" size="icon-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${title} up`} className="h-7 disabled:opacity-25">
                        <ChevronUp className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => move(i, 1)} disabled={i === g.stops.length - 1} aria-label={`Move ${title} down`} className="h-7 disabled:opacity-25">
                        <ChevronDown className="size-4" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="flex items-center gap-2 px-6 py-4">
              {(!isSaved || g.stops.length > 0) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (!confirm) return setConfirm(true);
                    deleteGuide(g.id);
                    setConfirm(false);
                    if (!isSaved) onClose();
                  }}
                  className={cn("gap-1.5 rounded-full", confirm ? "text-[#ff3b30] dark:text-[#ff453a]" : "text-muted-foreground")}
                >
                  <Trash2 className="size-4" /> {confirm ? (isSaved ? "Remove all?" : "Delete this tour?") : isSaved ? "Remove all" : "Delete"}
                </Button>
              )}
              <span className="flex-1" />
              {g.stops.length > 0 && (
                <SharePopover getUrl={() => shareUrl(g)} title={g.title} label={`Share ${g.title}`} note="The whole tour, with your notes, is in the link." variant="subtle" size="icon" side="top" />
              )}
              <Button onClick={() => onPlay(tour)} disabled={!stopsOf(tour, data).length} className="gap-1.5 px-5">
                <Play className="size-4 fill-current" /> Play
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
