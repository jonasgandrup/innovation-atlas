// Looks up the lead image of every linked Wikipedia article (records and people) and writes
// public/data/images.json: { "Article title": [commonsPath, width, height, credit, licence] }.
// Only freely licensed Commons files are kept (the API's default for page images), with their
// author and licence so the app can credit them.
// Places have no article on record, so their names are looked up: an article counts only if its
// coordinates lie close to the place (so "Cambridge" can't turn into the wrong Cambridge). Those go
// to public/data/places.json: { "place-id": "Article title" }.
// Run after `npm run data`; safe to re-run.
import fs from "node:fs";
import path from "node:path";
import { buildPlaces, cleanPlaceName } from "../src/lib/places.ts";
import { cleanCredit } from "./credit-text.mjs";

const API = "https://en.wikipedia.org/w/api.php";
const UA = "InnovationAtlas/1.0 (static site build script)";
const OUT = path.resolve("public/data/images.json");
const PLACES_OUT = path.resolve("public/data/places.json");

const data = JSON.parse(fs.readFileSync(path.resolve("public/data/innovations.json"), "utf8"));
const titles = new Set();
for (const inv of data) {
  if (inv.wiki) titles.add(inv.wiki);
  for (const p of inv.people) if (p.wiki) titles.add(p.wiki);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(base, params) {
  const url = `${base}?${new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...params })}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(1500 * 2 ** attempt); continue; }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`gave up: ${url}`);
}

const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const strip = (html = "") =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function km(a, b) {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// 0. places → their Wikipedia articles: try the name, its modern name, then its first part
const { places } = buildPlaces(data);
const candidates = new Map();
for (const p of places) {
  const name = cleanPlaceName(p.name);
  const now = name.match(/\(now ([^)]+)\)/)?.[1];
  const plain = name.replace(/\s*\(now [^)]*\)/, "");
  candidates.set(p.id, [...new Set([plain, now, plain.split(",")[0].trim()].filter(Boolean))]);
}
const pageOf = new Map();
const lookups = [...new Set([...candidates.values()].flat())];
for (const [n, batch] of chunk(lookups, 50).entries()) {
  const j = await get(API, { action: "query", prop: "coordinates|pageprops", ppprop: "disambiguation", colimit: "max", redirects: "1", titles: batch.join("|") });
  const back = new Map(batch.map((t) => [t, [t]]));
  const follow = (from, to) => back.set(to, [...(back.get(to) ?? []), ...(back.get(from) ?? [from])]);
  for (const x of j.query?.normalized ?? []) follow(x.from, x.to);
  for (const x of j.query?.redirects ?? []) follow(x.from, x.to);
  for (const pg of j.query?.pages ?? []) {
    if (pg.missing || pg.pageprops?.disambiguation !== undefined || !pg.coordinates?.length) continue;
    for (const t of back.get(pg.title) ?? [pg.title]) pageOf.set(t, { title: pg.title, coord: pg.coordinates[0] });
  }
  process.stdout.write(`\rplace articles ${n + 1}/${Math.ceil(lookups.length / 50)}`);
  await sleep(150);
}
const placeWiki = {};
for (const p of places) {
  const countryLevel = cleanPlaceName(p.name) === p.country;
  for (const c of candidates.get(p.id)) {
    const pg = pageOf.get(c);
    if (pg && km(p, pg.coord) <= (countryLevel ? 1500 : 60)) { placeWiki[p.id] = pg.title; titles.add(pg.title); break; }
  }
}
fs.writeFileSync(PLACES_OUT, JSON.stringify(placeWiki));
console.log(`\n${Object.keys(placeWiki).length} of ${places.length} places matched an article → ${path.relative(process.cwd(), PLACES_OUT)}`);

const all = [...titles];
console.log(`${all.length} articles`);

// 1. article → lead image file name
const fileOf = new Map();
for (const [n, batch] of chunk(all, 50).entries()) {
  const j = await get(API, { action: "query", prop: "pageimages", piprop: "name", redirects: "1", titles: batch.join("|") });
  const back = new Map(batch.map((t) => [t, t]));
  for (const x of j.query?.normalized ?? []) back.set(x.to, back.get(x.from) ?? x.from);
  for (const x of j.query?.redirects ?? []) back.set(x.to, back.get(x.from) ?? x.from);
  for (const p of j.query?.pages ?? []) if (p.pageimage) fileOf.set(back.get(p.title) ?? p.title, p.pageimage);
  process.stdout.write(`\rpage images ${n + 1}/${Math.ceil(all.length / 50)}`);
  await sleep(150);
}
console.log(`\n${fileOf.size} articles have a free lead image`);

// 2. file → path on Commons, size, author and licence
const files = [...new Set(fileOf.values())];
const info = new Map();
for (const [n, batch] of chunk(files, 50).entries()) {
  const j = await get(API, { // en.wikipedia serves Commons file info too
    action: "query", prop: "imageinfo", iiprop: "url|size|extmetadata",
    iiextmetadatafilter: "Artist|LicenseShortName|Credit", titles: batch.map((f) => `File:${f}`).join("|"),
  });
  const back = new Map(batch.map((f) => [`File:${f}`, f]));
  for (const x of j.query?.normalized ?? []) back.set(x.to, back.get(x.from) ?? x.from);
  for (const p of j.query?.pages ?? []) {
    const ii = p.imageinfo?.[0];
    if (!ii?.url?.includes("/wikipedia/commons/")) continue;
    const rel = ii.url.split("/wikipedia/commons/")[1].split("?")[0];
    const m = ii.extmetadata ?? {};
    // who made it, without upload notes, signatures or links (scripts/credit-text.mjs)
    const credit = cleanCredit(strip(m.Artist?.value)) || cleanCredit(strip(m.Credit?.value)) || "Wikimedia Commons";
    info.set(back.get(p.title) ?? p.title.replace(/^File:/, ""), [rel, ii.width, ii.height, credit, strip(m.LicenseShortName?.value) || ""]);
  }
  process.stdout.write(`\rimage info ${n + 1}/${Math.ceil(files.length / 50)}`);
  await sleep(150);
}

const out = {};
for (const t of [...fileOf.keys()].sort()) {
  const i = info.get(fileOf.get(t));
  // pictures a browser can show (no video, scans or TIFF), big enough to fill a card
  if (i && /\.(jpe?g|png|svg|gif|webp)$/i.test(i[0]) && i[1] >= 120 && i[2] >= 90) out[t] = i;
}
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`\n${Object.keys(out).length} images → ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
