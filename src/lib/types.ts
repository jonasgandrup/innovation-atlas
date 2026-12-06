import type { CategoryId, GroupId, PrizeId } from "./taxonomy";

export type Place = {
  place: string;
  country: string;
  iso2: string;
  lat: number;
  lng: number;
};

export type HeritagePlace = Place & { precision: "city" | "country" | "region" };

export type Person = {
  name: string;
  born: number | null;
  died: number | null;
  birthplace: Place | null;
  ethnicity: string;
  heritage: HeritagePlace;
  heritageNote?: string;
  group: GroupId;
  /** Set when the person is documented as a woman (data/people/women.json). */
  woman?: true;
  /** Exact title of the person's English Wikipedia article. */
  wiki?: string;
};

export type Source = { title: string; url: string };

export type Award = { prize: PrizeId; year: number; laureates?: string[] };

export type Innovation = {
  id: string;
  title: string;
  year: number;
  yearLabel: string;
  category: CategoryId;
  summary: string;
  attribution: "individual" | "team" | "culture";
  location: Place;
  people: Person[];
  awards?: Award[];
  /** Exact title of the English Wikipedia article about the innovation. */
  wiki?: string;
  /** Further references (https only). */
  sources?: Source[];
};

export type Mode = "heritage" | "birthplace" | "location";

/** One dot on the map: a person's role in one innovation. */
export type Dot = {
  index: number;
  innovation: Innovation;
  person: Person;
  personIndex: number;
  group: GroupId;
  groupOrder: number;
  /** Projected base-map coordinates (0..width, 0..height) for each view. */
  pos: Record<Mode, [number, number]>;
};

export type GeoData = {
  width: number;
  height: number;
  projection: { rotate: [number, number]; scale: number; translate: [number, number] };
  dotStep: number;
  landDots: number[];
  landPath: string;
  bordersPath: string;
};
