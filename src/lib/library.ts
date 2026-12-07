"use client";
import { useSyncExternalStore } from "react";
import type { Tour, TourStop } from "./tours";

// Your own tours, as guides in Maps: "Saved" (always there, first) and any you make, each a list of innovations,
// people and places with a note for each. Kept on this device (localStorage) and shared by putting the whole
// tour in a link, so there's no account.

export type ItemKind = "inv" | "person" | "place";
export type ItemRef = { kind: ItemKind; id: string };
export type GuideStop = ItemRef & { text: string };
export type Guide = { id: string; title: string; blurb: string; stops: GuideStop[]; updated: number };
export type Library = { guides: Guide[] };

export const SAVED_ID = "saved";
const KEY = "innovation-atlas:library";
const EMPTY: Library = { guides: [{ id: SAVED_ID, title: "Saved", blurb: "", stops: [], updated: 0 }] };

function load(): Library {
  try {
    const raw = localStorage.getItem(KEY);
    const lib = raw ? (JSON.parse(raw) as Library) : null;
    if (lib && Array.isArray(lib.guides)) {
      const guides = lib.guides.filter((g) => g && typeof g.id === "string" && Array.isArray(g.stops));
      if (!guides.some((g) => g.id === SAVED_ID)) guides.unshift(EMPTY.guides[0]);
      return { guides };
    }
  } catch {}
  return EMPTY;
}

let state: Library | null = null;
const listeners = new Set<() => void>();
const get = () => (state ??= load());
function set(next: Library) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  // another tab changed it
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    state = load();
    l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export const useLibrary = () => useSyncExternalStore(subscribe, get, () => EMPTY);
export const getLibrary = get;

const same = (a: ItemRef, b: ItemRef) => a.kind === b.kind && a.id === b.id;
export const inGuide = (g: Guide, item: ItemRef) => g.stops.some((s) => same(s, item));

function update(id: string, f: (g: Guide) => Guide) {
  set({ guides: get().guides.map((g) => (g.id === id ? { ...f(g), updated: Date.now() } : g)) });
}

/** Adds the item to the tour, or takes it out if it's there. */
export function toggleItem(guideId: string, item: ItemRef) {
  update(guideId, (g) => (inGuide(g, item) ? { ...g, stops: g.stops.filter((s) => !same(s, item)) } : { ...g, stops: [...g.stops, { ...item, text: "" }] }));
}

/** A new tour, optionally starting with one item and some stops; returns its id. */
export function createGuide(title: string, stops: GuideStop[] = [], blurb = ""): string {
  const id = `my-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  set({ guides: [...get().guides, { id, title: title.trim() || "My tour", blurb, stops, updated: Date.now() }] });
  return id;
}

export function editGuide(id: string, patch: Partial<Pick<Guide, "title" | "blurb" | "stops">>) {
  update(id, (g) => ({ ...g, ...patch }));
}

export function deleteGuide(id: string) {
  if (id === SAVED_ID) return editGuide(id, { stops: [] });
  set({ guides: get().guides.filter((g) => g.id !== id) });
}

/** A tour of yours, in the shape the tour player takes. */
export function guideTour(g: Guide): Tour {
  return {
    id: g.id,
    title: g.title,
    blurb: g.blurb || (g.id === SAVED_ID ? "Everything you’ve saved." : ""),
    cover: "",
    stops: g.stops.map((s): TourStop => (s.kind === "inv" ? { id: s.id, text: s.text } : s.kind === "place" ? { place: s.id, text: s.text } : { person: s.id, text: s.text })),
    mine: true,
  };
}

// ---- links -------------------------------------------------------------------------------------
// A shared tour travels whole in the link: {t: title, b: blurb, s: [[kind, id, note], …]} as base64url JSON.

const K: Record<ItemKind, string> = { inv: "i", person: "n", place: "a" };
const UNK: Record<string, ItemKind> = { i: "inv", n: "person", a: "place" };

export function encodeGuide(g: Pick<Guide, "title" | "blurb" | "stops">): string {
  const json = JSON.stringify({ t: g.title, b: g.blurb || undefined, s: g.stops.map((s) => (s.text ? [K[s.kind], s.id, s.text] : [K[s.kind], s.id])) });
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeGuide(code: string): Pick<Guide, "title" | "blurb" | "stops"> | null {
  try {
    const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (typeof o?.t !== "string" || !Array.isArray(o.s)) return null;
    const stops: GuideStop[] = [];
    for (const x of o.s) {
      if (!Array.isArray(x) || !UNK[x[0]] || typeof x[1] !== "string") continue;
      stops.push({ kind: UNK[x[0]], id: x[1], text: typeof x[2] === "string" ? x[2].slice(0, 2000) : "" });
    }
    return { title: o.t.slice(0, 120), blurb: typeof o.b === "string" ? o.b.slice(0, 400) : "", stops: stops.slice(0, 100) };
  } catch {
    return null;
  }
}

/** The tour a shared link holds, ready to play (not saved until you save it). */
export function sharedTour(code: string): Tour | null {
  const g = decodeGuide(code);
  return g ? { ...guideTour({ ...g, id: "shared", updated: 0 }), mine: false, shared: true } : null;
}
