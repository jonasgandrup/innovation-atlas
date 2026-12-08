import { geoEqualEarth } from "d3-geo";
import type { Dot, GeoData, Innovation, Mode } from "./types";
import { GROUP_INDEX } from "./taxonomy";
import { buildPlaces, type PlaceIndex } from "./places";

export type AtlasData = {
  geo: GeoData;
  innovations: Innovation[];
  byId: Map<string, Innovation>;
  /** Named people (not cultures) → every innovation credited to them, oldest first. */
  byPerson: Map<string, Innovation[]>;
  dots: Dot[];
  /** Every city, lab or site where work happened or someone was born. */
  places: PlaceIndex;
  /** The other side of `builtOn`: later innovations that built on each one, oldest first. */
  ledTo: Map<string, { id: string; note: string }[]>;
  project: (lng: number, lat: number) => [number, number];
};

/** Resolve a file shipped next to the page, so the static export also works from a sub-path. */
export function assetUrl(rel: string) {
  if (typeof document === "undefined") return rel;
  return new URL(rel, document.baseURI).toString();
}

async function fetchJson<T>(rel: string, onBytes?: (n: number) => void): Promise<T> {
  const res = await fetch(assetUrl(rel));
  if (!res.ok) throw new Error(`Failed to load ${rel} (${res.status})`);
  if (!res.body || !onBytes) return res.json();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    n += value.length;
    onBytes(n);
  }
  const buf = new Uint8Array(n);
  let o = 0;
  for (const c of chunks) { buf.set(c, o); o += c.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}

export async function loadAtlas(onProgress?: (bytes: number) => void): Promise<AtlasData> {
  let a = 0, b = 0;
  const [geo, innovations] = await Promise.all([
    fetchJson<GeoData>("data/geo.json", (n) => { a = n; onProgress?.(a + b); }),
    fetchJson<Innovation[]>("data/innovations.json", (n) => { b = n; onProgress?.(a + b); }),
  ]);
  const proj = geoEqualEarth().rotate(geo.projection.rotate).scale(geo.projection.scale).translate(geo.projection.translate);
  const project = (lng: number, lat: number): [number, number] => {
    const p = proj([lng, lat]);
    return p ? [p[0], p[1]] : [0, 0];
  };
  const dots: Dot[] = [];
  for (const inv of innovations) {
    const loc = project(inv.location.lng, inv.location.lat);
    inv.people.forEach((person, personIndex) => {
      const her = project(person.heritage.lng, person.heritage.lat);
      const birth = person.birthplace ? project(person.birthplace.lng, person.birthplace.lat) : her;
      const pos: Record<Mode, [number, number]> = { heritage: her, birthplace: birth, location: loc };
      dots.push({ index: dots.length, innovation: inv, person, personIndex, group: person.group, groupOrder: GROUP_INDEX[person.group] ?? 0, pos });
    });
  }
  const byPerson = new Map<string, Innovation[]>();
  for (const inv of innovations) {
    if (inv.attribution === "culture") continue;
    for (const p of inv.people) {
      const list = byPerson.get(p.name);
      if (list) { if (!list.includes(inv)) list.push(inv); } else byPerson.set(p.name, [inv]);
    }
  }
  const ledTo = new Map<string, { id: string; note: string }[]>();
  for (const inv of innovations) for (const b of inv.builtOn ?? []) ledTo.set(b.id, [...(ledTo.get(b.id) ?? []), { id: inv.id, note: b.note }]);
  return { geo, innovations, byId: new Map(innovations.map((i) => [i.id, i])), byPerson, dots, places: buildPlaces(innovations), project, ledTo };
}
