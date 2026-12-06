import {
  Atom, Cog, Cpu, Dna, FlaskConical, HeartPulse, House, Plane, Radio, Sigma, Telescope, Wheat, Zap,
  type LucideIcon,
} from "lucide-react";
import { MAX_YEAR, MIN_YEAR } from "@/lib/timescale";

/**
 * Heritage colour groups. Eight hues from a validated categorical palette, assigned so that
 * groups whose dots sit next to each other on the map (e.g. Northern/Western vs Southern Europe,
 * Middle East vs South Asia) stay distinguishable under protan/deutan colour-vision deficiency.
 * Order is fixed (west → east) and never re-ranked by count.
 */
export const GROUPS = [
  { id: "nw-europe", label: "Northern & Western Europe", short: "N & W Europe", examples: "British, Irish, French, German, Dutch, Swiss, Austrian, Nordic", light: "#257de0", dark: "#338ced" },
  { id: "s-europe", label: "Southern Europe", short: "S Europe", examples: "Italian, Spanish, Portuguese, Greek, Maltese", light: "#00b894", dark: "#00a888" },
  { id: "e-europe", label: "Eastern Europe", short: "E Europe", examples: "Polish, Russian, Ukrainian, Czech, Hungarian, Romanian, Balkan, Baltic", light: "#f47230", dark: "#e76624" },
  { id: "mena", label: "Middle East & North Africa", short: "Middle East", examples: "Arab, Persian, Turkish, Kurdish, Armenian, Egyptian, Central Asian", light: "#6a4ce2", dark: "#9887ef" },
  { id: "ss-africa", label: "Sub-Saharan Africa", short: "Africa", examples: "West, East, Central & Southern African, and the African diaspora", light: "#ec4647", dark: "#eb6263" },
  { id: "s-asia", label: "South Asia", short: "South Asia", examples: "Indian, Pakistani, Bengali, Sri Lankan, Nepali", light: "#f2a600", dark: "#d28e05" },
  { id: "e-asia", label: "East & Southeast Asia", short: "East Asia", examples: "Chinese, Japanese, Korean, Vietnamese, Thai, Filipino, Indonesian", light: "#ee7fac", dark: "#e24d8b" },
  { id: "americas-oceania", label: "Americas & Oceania", short: "Americas & Pacific", examples: "Indigenous peoples (Maya, Inca, Cherokee, Navajo), mestizo Latin Americans, Polynesian, Papuan, Aboriginal Australian", light: "#008a17", dark: "#0aac23" },
] as const;

export type GroupId = (typeof GROUPS)[number]["id"];
export const GROUP_INDEX: Record<GroupId, number> = Object.fromEntries(GROUPS.map((g, i) => [g.id, i])) as Record<GroupId, number>;
export const GROUP_BY_ID = Object.fromEntries(GROUPS.map((g) => [g.id, g])) as Record<GroupId, (typeof GROUPS)[number]>;

export const CATEGORIES: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "mathematics", label: "Mathematics", icon: Sigma },
  { id: "physics", label: "Physics", icon: Atom },
  { id: "chemistry", label: "Chemistry", icon: FlaskConical },
  { id: "astronomy", label: "Astronomy & Space", icon: Telescope },
  { id: "medicine", label: "Medicine & Health", icon: HeartPulse },
  { id: "biology", label: "Life Sciences", icon: Dna },
  { id: "computing", label: "Computing & Electronics", icon: Cpu },
  { id: "communication", label: "Communication & Media", icon: Radio },
  { id: "transport", label: "Transportation", icon: Plane },
  { id: "energy", label: "Energy & Power", icon: Zap },
  { id: "engineering", label: "Engineering & Materials", icon: Cog },
  { id: "agriculture", label: "Agriculture & Food", icon: Wheat },
  { id: "everyday", label: "Everyday Life", icon: House },
];
export type CategoryId =
  | "mathematics" | "physics" | "chemistry" | "astronomy" | "medicine" | "biology" | "computing"
  | "communication" | "transport" | "energy" | "engineering" | "agriculture" | "everyday";
export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, (typeof CATEGORIES)[number]>;

export const PRIZES = [
  { id: "nobel-physics", label: "Nobel Prize in Physics", short: "Nobel · Physics", family: "nobel" },
  { id: "nobel-chemistry", label: "Nobel Prize in Chemistry", short: "Nobel · Chemistry", family: "nobel" },
  { id: "nobel-medicine", label: "Nobel Prize in Physiology or Medicine", short: "Nobel · Medicine", family: "nobel" },
  { id: "turing", label: "Turing Award", short: "Turing Award", family: "turing" },
  { id: "fields", label: "Fields Medal", short: "Fields Medal", family: "math" },
  { id: "abel", label: "Abel Prize", short: "Abel Prize", family: "math" },
] as const;
export type PrizeId = (typeof PRIZES)[number]["id"];
export const PRIZE_BY_ID = Object.fromEntries(PRIZES.map((p) => [p.id, p])) as Record<PrizeId, (typeof PRIZES)[number]>;

/** Award filter: everything, any of the prizes, or one family of prizes. */
export const AWARD_FILTERS = [
  { id: "all", label: "All innovations", match: null },
  { id: "any", label: "Any major prize", match: ["nobel", "turing", "math"] },
  { id: "nobel", label: "Nobel Prizes", match: ["nobel"] },
  { id: "turing", label: "Turing Award", match: ["turing"] },
  { id: "math", label: "Fields Medal & Abel Prize", match: ["math"] },
] as const;
export type AwardFilterId = (typeof AWARD_FILTERS)[number]["id"];

export const MODES = [
  { id: "heritage", label: "Heritage", long: "Ancestral origin" },
  { id: "birthplace", label: "Birthplace", long: "Where they were born" },
  { id: "location", label: "Where it happened", long: "Where the work was done" },
] as const;

export const ERAS = [
  { id: "all", label: "All time", from: MIN_YEAR, to: MAX_YEAR },
  { id: "prehistory", label: "Prehistory", from: MIN_YEAR, to: -3001 },
  { id: "ancient", label: "Ancient", from: -3000, to: 499 },
  { id: "medieval", label: "Medieval", from: 500, to: 1449 },
  { id: "early-modern", label: "Early modern", from: 1450, to: 1759 },
  { id: "industrial", label: "Industrial", from: 1760, to: 1899 },
  { id: "modern", label: "20th century", from: 1900, to: 1969 },
  { id: "digital", label: "Digital age", from: 1970, to: MAX_YEAR },
] as const;
