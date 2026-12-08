import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Innovation } from "./types";
import { PRIZE_BY_ID } from "./taxonomy";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const fmtInt = (n: number) => n.toLocaleString("en-US");

/** Deep time reads in years ago (counted from 2000); history in BCE/CE. */
export function fmtYear(y: number) {
  if (y < -10000) return yearsAgo(y, false);
  if (y < 0) return `${Math.abs(y).toLocaleString("en-US")} BCE`;
  if (y < 1000) return `${y} CE`;
  return String(y);
}

/** Compact form for axis ticks, table cells and readouts. */
export function fmtYearShort(y: number) {
  if (y < -10000) return yearsAgo(y, true);
  if (y < 0) return `${Math.abs(y).toLocaleString("en-US")} BCE`;
  return String(y);
}

function yearsAgo(y: number, short: boolean) {
  const ago = 2000 - y;
  if (ago >= 1e6) {
    const m = ago / 1e6;
    const s = m >= 10 ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, "");
    return short ? `${s}M yrs ago` : `${s} million years ago`;
  }
  const k = Math.round(ago / 1000);
  return short ? `${k}k yrs ago` : `${(k * 1000).toLocaleString("en-US")} years ago`;
}

/** Great-circle distance in km. */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Awards won by one person for this innovation (matched by name in the laureate list). */
export function personAwards(inv: Innovation, name: string) {
  return (inv.awards ?? []).filter((a) => a.laureates?.includes(name));
}

export function awardMatches(inv: Innovation, families: readonly string[] | null) {
  if (!families) return true;
  return (inv.awards ?? []).some((a) => families.includes(PRIZE_BY_ID[a.prize]?.family));
}

/** Link to an English Wikipedia article by its exact title. */
export function wikiUrl(title: string) {
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
}

/** Link to a Wikipedia search, for records without a verified article. */
export function wikiSearchUrl(q: string) {
  return `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q.replace(/\s*\(.*?\)\s*/g, " ").trim())}`;
}

/** Host name for display ("www.nobelprize.org" → "nobelprize.org"). */
export function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

/** "1867 – 1934", "born 1952" or null. */
export function lifespan(p: { born: number | null; died: number | null }) {
  if (p.born == null && p.died == null) return null;
  const b = p.born == null ? "?" : fmtYear(p.born);
  if (p.died == null) return p.born != null && p.born > 1900 ? `born ${b}` : b;
  return `${b} – ${fmtYear(p.died)}`;
}

/**
 * How old someone was in the year of a work, in whole years. Null when the birth year isn't known, the work came
 * after their death, or the dates don't add up (credit shared across a long story can list someone for a year
 * before their part in it).
 */
export function ageIn(p: { born: number | null; died: number | null }, year: number): number | null {
  if (p.born == null || (p.died != null && year > p.died)) return null;
  const a = year - p.born;
  return a >= 10 && a <= 100 ? a : null;
}

/**
 * "aged 39", "aged about 46" (birth years before 1500 are rarely exact), or "after their death" for a work that
 * came out once they had died (Bayes' theorem, say). Works that took years to finish only get an age.
 */
export function ageLabel(p: { born: number | null; died: number | null; workYear?: number }, inv: { year: number; yearLabel: string }): string | null {
  // a person's own part can come years before or after the record's year
  const own = p.workYear != null && p.workYear !== inv.year ? p.workYear : null;
  const year = own ?? inv.year;
  if (p.born != null && p.died != null && year > p.died) return own == null && /[–-]\s*\d/.test(inv.yearLabel) ? null : "after their death";
  const a = ageIn(p, year);
  const age = a == null ? null : p.born! < 1500 ? `aged about ${a}` : `aged ${a}`;
  return own == null ? age : age ? `in ${fmtYear(own)}, ${age}` : `in ${fmtYear(own)}`;
}

/** "December 17, 1903" from "1903-12-17". */
export function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

/** "Dec 17, 1903" from "1903-12-17". */
export function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

/** The when of an innovation: its exact day when known, else its year label. */
export function whenLabel(inv: { date?: string; yearLabel: string }) {
  return inv.date ? fmtDate(inv.date) : inv.yearLabel;
}

/** "Paris, France", without repeating the country. */
export function placeLine(p: { place: string; country: string }) {
  if (!p.place || p.place === p.country) return p.country;
  if (p.place.toLowerCase().includes(p.country.toLowerCase())) return p.place;
  return `${p.place}, ${p.country}`;
}

/** "Bardeen, Brattain & Shockley" */
export function joinNames(names: string[]) {
  return names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}
