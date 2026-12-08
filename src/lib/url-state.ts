import type { Mode } from "./types";
import { AWARD_FILTERS, CATEGORIES, GROUPS, MODES, type AwardFilterId, type CategoryId, type GroupId } from "./taxonomy";
import { MAX_YEAR, MIN_YEAR } from "./timescale";

/**
 * The view lives in the URL hash so any view can be shared or bookmarked:
 * #v=birthplace&t=1900,1950&f=physics,chemistry&g=nw-europe,e-asia&p=nobel&w=1&i=transistor
 * and #n=John%20Bardeen (a person), #at=paris (a place) or #tour=to-space&stop=3 (a tour, at its third stop);
 * #guide=…&stop=1 holds a whole tour someone made (src/lib/library.ts). #near=1 is the "Near you" card: only that
 * it is open, never where you are, so Back can return to it and no link ever carries a location.
 * Defaults are left out, so the plain page has no hash. A bare #id (older links) selects that innovation.
 */
export type ViewState = {
  mode: Mode;
  range: [number, number];
  cats: CategoryId[];
  groups: GroupId[];
  award: AwardFilterId;
  women: boolean;
  id: string | null;
  /** A person whose page is open. */
  person: string | null;
  /** A place whose page is open (its id in the place index). */
  place: string | null;
  /** A tour in progress, and its stop (0-based here, 1-based in the URL). */
  tour: string | null;
  stop: number;
  /** A tour from someone's link, encoded whole (its tour id is then "shared"). */
  guide?: string | null;
  /** The "Near you" card is open. */
  near?: boolean;
};

const ALL_CATS = CATEGORIES.map((c) => c.id as CategoryId);
const ALL_GROUPS = GROUPS.map((g) => g.id as GroupId);

export function encodeState(s: ViewState) {
  const q: string[] = [];
  if (s.mode !== "heritage") q.push(`v=${s.mode}`);
  if (s.range[0] !== MIN_YEAR || s.range[1] !== MAX_YEAR) q.push(`t=${s.range[0]},${s.range[1]}`);
  if (s.cats.length !== ALL_CATS.length) q.push(`f=${s.cats.join(",")}`);
  if (s.groups.length !== ALL_GROUPS.length) q.push(`g=${s.groups.join(",")}`);
  if (s.award !== "all") q.push(`p=${s.award}`);
  if (s.women) q.push("w=1");
  if (s.id) q.push(`i=${encodeURIComponent(s.id)}`);
  if (s.person) q.push(`n=${encodeURIComponent(s.person)}`);
  if (s.place) q.push(`at=${encodeURIComponent(s.place)}`);
  if (s.near) q.push("near=1");
  if (s.guide) q.push(`guide=${s.guide}`, `stop=${s.stop + 1}`);
  else if (s.tour) q.push(`tour=${encodeURIComponent(s.tour)}`, `stop=${s.stop + 1}`);
  return q.join("&");
}

/** Parses a hash (with or without the leading #). Only valid values come back; anything else is ignored. */
export function decodeHash(hash: string): Partial<ViewState> {
  const h = hash.replace(/^#/, "");
  if (!h) return {};
  if (!h.includes("=")) return { id: decodeURIComponent(h) };
  const out: Partial<ViewState> = {};
  for (const part of h.split("&")) {
    const [k, raw = ""] = part.split("=");
    const v = decodeURIComponent(raw);
    if (k === "v" && MODES.some((m) => m.id === v)) out.mode = v as Mode;
    else if (k === "t") {
      const [a, b] = v.split(",").map(Number);
      if (Number.isFinite(a) && Number.isFinite(b) && a <= b) out.range = [Math.max(MIN_YEAR, a), Math.min(MAX_YEAR, b)];
    } else if (k === "f") {
      const c = v.split(",").filter((x): x is CategoryId => (ALL_CATS as string[]).includes(x));
      if (c.length) out.cats = c;
    } else if (k === "g") {
      const g = v.split(",").filter((x): x is GroupId => (ALL_GROUPS as string[]).includes(x));
      if (g.length) out.groups = g;
    } else if (k === "p" && AWARD_FILTERS.some((a) => a.id === v)) out.award = v as AwardFilterId;
    else if (k === "w") out.women = v === "1";
    else if (k === "i" && v) out.id = v;
    else if (k === "n" && v) out.person = v;
    else if (k === "at" && v) out.place = v;
    else if (k === "near" && v === "1") out.near = true;
    else if (k === "tour" && v) out.tour = v;
    else if (k === "guide" && /^[\w-]+$/.test(v)) {
      out.guide = v;
      out.tour = "shared";
    }
    else if (k === "stop" && /^\d+$/.test(v)) out.stop = Math.max(0, Number(v) - 1);
  }
  return out;
}
