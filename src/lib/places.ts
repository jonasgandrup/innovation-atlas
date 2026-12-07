// The atlas's places: every city, lab or site where work happened or someone was born, with the many ways the
// data spells one place ("Murray Hill, New Jersey (Bell Labs)", "Bell Labs, Murray Hill, New Jersey") merged
// into one. Pure and dependency-free, so the image script can import it too (Node strips the types).
import type { Innovation, Person } from "./types";

export type PlaceInfo = {
  /** Stable slug for links: "paris", "cambridge-massachusetts". */
  id: string;
  /** "Paris", "Cambridge, Massachusetts", "Chang'an (now Xi'an)". */
  name: string;
  country: string;
  lat: number;
  lng: number;
  /** Innovations that happened here, oldest first. */
  works: Innovation[];
  /** Named people born here, each with everything they're credited with, by birth year. */
  born: { person: Person; works: Innovation[] }[];
  /** Other names the data uses for this place (labs, old names), for search. */
  aliases: string[];
};

export type PlaceIndex = {
  places: PlaceInfo[];
  byId: Map<string, PlaceInfo>;
  /** The place a recorded location or birthplace belongs to. */
  of: (p: { place: string; country: string; lat: number; lng: number }) => PlaceInfo | undefined;
};

const rawKey = (p: { place: string; country: string; lat: number; lng: number }) => `${p.place}|${p.country}|${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** "Murray Hill, New Jersey (Bell Labs)" → "Murray Hill, New Jersey"; an old name's "(now Xi'an)" stays. */
export function cleanPlaceName(s: string) {
  return s.replace(/\s*\((?!now )[^)]*\)/g, "").replace(/\s+/g, " ").trim();
}

const STOP = new Set([
  "university", "college", "institute", "institution", "laboratory", "laboratories", "labs", "lab", "school", "hospital",
  "observatory", "research", "centre", "center", "museum", "society", "royal", "national", "city", "county", "province",
  "region", "state", "district", "near", "the", "of", "and", "de", "del", "la", "le", "von", "now", "new", "old", "north",
  "south", "east", "west", "upper", "lower", "san", "santa", "saint", "st", "port", "mount", "valley", "island", "basin",
]);
const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9']+/).filter((w) => w.length >= 4 && !STOP.has(w));
/** Words that name the place itself (the first part and any bracket), and every word. */
function tokens(name: string) {
  const head = [name.split(",")[0], ...(name.match(/\(([^)]*)\)/g) ?? [])].join(" ");
  return { head: new Set(words(head)), all: new Set(words(name)) };
}

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "place";

type Raw = { place: string; country: string; lat: number; lng: number; weight: number };
/** `core`: the words of the place's own name (its busiest spelling); `head`: words naming any of its spellings. */
type Cluster = { members: Raw[]; lat: number; lng: number; country: string; name0: string; core: Set<string>; head: Set<string> };

export function buildPlaces(innovations: Innovation[]): PlaceIndex {
  // every recorded place, weighted by how often it's used (work counts double: those are the places people look for)
  const raws = new Map<string, Raw>();
  const add = (p: { place: string; country: string; lat: number; lng: number }, w: number) => {
    const k = rawKey(p);
    const r = raws.get(k);
    if (r) r.weight += w; else raws.set(k, { place: p.place, country: p.country, lat: p.lat, lng: p.lng, weight: w });
  };
  const seenBirth = new Set<string>();
  for (const inv of innovations) {
    add(inv.location, 2);
    if (inv.attribution === "culture") continue;
    for (const p of inv.people) {
      if (!p.birthplace || seenBirth.has(p.name)) continue;
      seenBirth.add(p.name);
      add(p.birthplace, 1);
    }
  }

  // greedy grouping, busiest first: the same spot, or the same name a short way off, is one place. Names match on
  // the words that name the place ("Cavendish Laboratory, Cambridge" names Cambridge), never on a region alone
  // ("Lynn, Massachusetts" is not Boston, even though "Massachusetts General Hospital" is there)
  const clusters: Cluster[] = [];
  const clusterOf = new Map<string, Cluster>();
  const sorted = [...raws.entries()].sort((a, b) => b[1].weight - a[1].weight || a[0].localeCompare(b[0]));
  for (const [k, r] of sorted) {
    const t = tokens(r.place);
    const clean = cleanPlaceName(r.place);
    let best: Cluster | null = null, bd = Infinity;
    for (const c of clusters) {
      if (c.country !== r.country) continue;
      const d = km(r, c);
      if (d >= bd) continue;
      // the very same name is the same place even where its coordinates disagree a little (or a lot, for a country)
      if (clean === c.name0 && (d < 150 || clean === r.country)) { best = c; bd = d; continue; }
      if (d > 40) continue;
      const named = [...t.head].some((w) => c.head.has(w)) || [...t.all].some((w) => c.core.has(w));
      if (d < 1.5 || named) { best = c; bd = d; }
    }
    if (!best) {
      best = { members: [], lat: r.lat, lng: r.lng, country: r.country, name0: clean, core: new Set(words(clean.split(",")[0])), head: new Set() };
      clusters.push(best);
    }
    best.members.push(r);
    for (const w of t.head) best.head.add(w);
    clusterOf.set(k, best);
  }

  // name each place by its most used spelling (shorter wins a tie), and give it a unique slug
  const used = new Set<string>();
  const info = new Map<Cluster, PlaceInfo>();
  for (const c of clusters) {
    const votes = new Map<string, number>();
    for (const m of c.members) votes.set(cleanPlaceName(m.place), (votes.get(cleanPlaceName(m.place)) ?? 0) + m.weight);
    const name = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length || a[0].localeCompare(b[0]))[0][0];
    let id = slug(name);
    if (used.has(id)) id = `${id}-${slug(c.country)}`;
    for (let n = 2; used.has(id); n++) id = `${slug(name)}-${n}`;
    used.add(id);
    const aliases = new Set<string>();
    for (const m of c.members) {
      if (cleanPlaceName(m.place) !== name) aliases.add(cleanPlaceName(m.place));
      for (const b of m.place.match(/\(([^)]*)\)/g) ?? []) aliases.add(b.slice(1, -1).replace(/^now /, ""));
    }
    info.set(c, { id, name, country: c.country, lat: c.lat, lng: c.lng, works: [], born: [], aliases: [...aliases] });
  }

  const of = (p: { place: string; country: string; lat: number; lng: number }) => {
    const c = clusterOf.get(rawKey(p));
    return c ? info.get(c) : undefined;
  };
  const byName = new Map<string, Innovation[]>();
  for (const inv of [...innovations].sort((a, b) => a.year - b.year)) {
    of(inv.location)?.works.push(inv);
    if (inv.attribution === "culture") continue;
    for (const p of inv.people) {
      const list = byName.get(p.name);
      if (list) { if (!list.includes(inv)) list.push(inv); } else byName.set(p.name, [inv]);
    }
  }
  for (const [name, works] of byName) {
    const person = works[0].people.find((p) => p.name === name)!;
    if (person.birthplace) of(person.birthplace)?.born.push({ person, works });
  }
  const places = [...info.values()];
  for (const p of places) p.born.sort((a, b) => (a.person.born ?? 9999) - (b.person.born ?? 9999) || a.person.name.localeCompare(b.person.name));
  places.sort((a, b) => b.works.length + b.born.length - (a.works.length + a.born.length) || a.name.localeCompare(b.name));
  return { places, byId: new Map(places.map((p) => [p.id, p])), of };
}
