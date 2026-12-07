import fs from "node:fs";
import path from "node:path";
import type { GeoData, Innovation } from "./types";
import type { Images } from "./image-url";

/**
 * Build-time helpers for the pages that are not the app itself: the per-innovation share pages and
 * the generated preview image. They read the same JSON the app loads.
 */
const read = <T,>(f: string): T => JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data", f), "utf8"));

let cache: { innovations: Innovation[]; images: Images; geo: GeoData } | null = null;
export function siteData() {
  if (!cache) {
    let images: Images = {};
    try { images = read<Images>("images.json"); } catch {}
    cache = { innovations: read<Innovation[]>("innovations.json"), images, geo: read<GeoData>("geo.json") };
  }
  return cache;
}

/**
 * Absolute URLs in link previews need the site's address: SITE_URL if set, else the production
 * address Vercel provides at build time.
 */
export const SITE_URL =
  process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const SITE_DESCRIPTION =
  "An interactive map of human inventions and discoveries, placed by the heritage, birthplace and workplace of the people behind them.";
