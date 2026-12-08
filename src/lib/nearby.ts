// What happened near a point on Earth: the places with work closest to it, what happened there and who was born
// nearby. Used for "Near you", from the visitor's location, which never leaves the device.
import type { Innovation, Person } from "./types";
import type { PlaceIndex, PlaceInfo } from "./places";
import { haversineKm } from "./utils";

export type LngLat = { lng: number; lat: number };

export type Nearby = {
  here: LngLat;
  /** How far the search reached, in km: as close as still finds a few places. */
  radius: number;
  /** Places with work within the radius, nearest first (at least the closest few, however far). */
  places: { p: PlaceInfo; km: number }[];
  /** Everything that happened within the radius, oldest first. */
  works: Innovation[];
  /** Named people born within the radius, by birth year. */
  born: { person: Person; works: Innovation[]; km: number; place: PlaceInfo }[];
};

/** Each step out, the radius grows until it holds at least three places where work happened. */
const RADII = [50, 100, 250, 500, 1000];

export function nearby(index: PlaceIndex, here: LngLat): Nearby {
  const all = index.places.map((p) => ({ p, km: haversineKm(here, p) })).sort((a, b) => a.km - b.km);
  const withWork = all.filter((x) => x.p.works.length > 0);
  const radius = RADII.find((r) => withWork.filter((x) => x.km <= r).length >= 3) ?? RADII[RADII.length - 1];
  const inside = withWork.filter((x) => x.km <= radius);
  // somewhere far from everything (an island, the open sea): still show the closest three
  const places = inside.length ? inside : withWork.slice(0, 3);
  const works = places.flatMap((x) => x.p.works).sort((a, b) => a.year - b.year);
  const born = all
    .filter((x) => x.km <= radius)
    .flatMap((x) => x.p.born.map((b) => ({ ...b, km: x.km, place: x.p })))
    .sort((a, b) => (a.person.born ?? 0) - (b.person.born ?? 0));
  return { here, radius, places, works, born };
}

/** "12 km", "1,240 km", "under 1 km". */
export function fmtKm(km: number) {
  if (km < 1) return "under 1 km";
  return `${Math.round(km).toLocaleString("en-US")} km`;
}
