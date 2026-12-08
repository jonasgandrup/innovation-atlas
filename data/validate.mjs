// Usage: node data/validate.mjs <file.json> [more files...]   (research records, or award tags from data/awards/)
// Validates innovation records against the Innovation Atlas schema.
import fs from "node:fs";
const CATEGORIES = ["mathematics","physics","chemistry","astronomy","medicine","biology","computing","communication","transport","energy","engineering","agriculture","everyday"];
const ATTR = ["individual","team","culture"];
const PREC = ["city","country","region"];
const PRIZES = ["nobel-physics","nobel-chemistry","nobel-medicine","turing","fields","abel"];
const MIN_YEAR = -3300000;
let errors = 0, total = 0;
const ids = new Map();
const err = (f, id, m) => { errors++; console.log(`✗ ${f} [${id}] ${m}`); };
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const checkPlace = (f, id, p, label, needIso) => {
  if (!p || typeof p !== "object") return err(f, id, `${label} missing`);
  if (!p.place || typeof p.place !== "string") err(f, id, `${label}.place missing`);
  if (!p.country || typeof p.country !== "string") err(f, id, `${label}.country missing`);
  if (needIso && !/^[A-Z]{2}$/.test(p.iso2 || "")) err(f, id, `${label}.iso2 must be 2 uppercase letters, got ${p.iso2}`);
  if (!isNum(p.lat) || p.lat < -90 || p.lat > 90) err(f, id, `${label}.lat invalid`);
  if (!isNum(p.lng) || p.lng < -180 || p.lng > 180) err(f, id, `${label}.lng invalid`);
};
const isWikiTitle = (t) => typeof t === "string" && t.trim().length > 0 && !/^https?:/.test(t) && !t.includes("_") && t.length <= 200;
const checkSources = (f, id, s) => {
  if (!Array.isArray(s) || s.length > 4) return err(f, id, "sources must be an array of at most 4 { title, url }");
  for (const x of s) {
    if (!x || typeof x.title !== "string" || !x.title.trim()) err(f, id, "source.title missing");
    if (!x || typeof x.url !== "string" || !/^https:\/\/[^\s]+$/.test(x.url)) err(f, id, `source.url must be an https URL (${x?.url})`);
  }
};
const checkAward = (f, id, a) => {
  if (!PRIZES.includes(a?.prize)) err(f, id, `award.prize must be one of ${PRIZES.join(",")}`);
  if (!Number.isInteger(a?.year) || a.year < 1901 || a.year > 2026) err(f, id, "award.year must be an integer 1901..2026");
  if (a?.laureates !== undefined && (!Array.isArray(a.laureates) || a.laureates.some((n) => typeof n !== "string" || !n))) err(f, id, "award.laureates must be an array of names");
};
for (const f of process.argv.slice(2)) {
  let data;
  try { data = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { err(f, "-", "JSON parse error: " + e.message); continue; }
  if (!Array.isArray(data)) { err(f, "-", "top level must be an array"); continue; }
  for (const r of data) {
    total++;
    const id = r?.id ?? "?";
    // award tag for an existing record (data/awards/*.json): { id, prize, year, laureates? }
    if (r && r.title === undefined && r.prize !== undefined) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) err(f, id, "id must be kebab-case");
      checkAward(f, id, r);
      continue;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) err(f, id, "id must be kebab-case");
    if (ids.has(id)) err(f, id, `duplicate id (also in ${ids.get(id)})`); else ids.set(id, f);
    if (!r.title) err(f, id, "title missing");
    if (!Number.isInteger(r.year) || r.year < MIN_YEAR || r.year > 2026) err(f, id, `year must be integer (${MIN_YEAR}..2026)`);
    if (!r.yearLabel) err(f, id, "yearLabel missing");
    if (!CATEGORIES.includes(r.category)) err(f, id, `category must be one of ${CATEGORIES.join(",")}`);
    if (!r.summary || r.summary.length < 30) err(f, id, "summary missing/too short");
    if (r.summary && r.summary.length > 320) err(f, id, `summary too long (${r.summary.length} > 320 chars)`);
    if (!ATTR.includes(r.attribution)) err(f, id, "attribution invalid");
    checkPlace(f, id, r.location, "location", true);
    if (r.wiki !== undefined && !isWikiTitle(r.wiki)) err(f, id, `wiki must be an English Wikipedia article title with spaces, not a URL (${r.wiki})`);
    if (r.sources !== undefined) checkSources(f, id, r.sources);
    if (r.awards !== undefined) {
      if (!Array.isArray(r.awards)) err(f, id, "awards must be an array");
      else for (const a of r.awards) checkAward(f, id, a);
    }
    if (!Array.isArray(r.people) || r.people.length === 0) { err(f, id, "people must be non-empty array"); continue; }
    for (const p of r.people) {
      const pid = `${id}/${p?.name}`;
      if (!p.name) err(f, pid, "person.name missing");
      if (!p.ethnicity) err(f, pid, "person.ethnicity missing");
      if (p.wiki !== undefined && !isWikiTitle(p.wiki)) err(f, pid, `person.wiki must be a Wikipedia article title (${p.wiki})`);
      if (r.attribution !== "culture") {
        if (p.born != null && !Number.isInteger(p.born)) err(f, pid, "born must be integer or null");
        if (p.died != null && !Number.isInteger(p.died)) err(f, pid, "died must be integer or null");
        if (p.workYear !== undefined && !Number.isInteger(p.workYear)) err(f, pid, "workYear (the year of this person's own part) must be an integer");
        if (p.birthplace !== null) checkPlace(f, pid, p.birthplace, "birthplace", true);
      }
      checkPlace(f, pid, p.heritage, "heritage", true);
      if (p.heritage && !PREC.includes(p.heritage.precision)) err(f, pid, "heritage.precision must be city|country|region");
    }
  }
}
console.log(`\n${total} records checked, ${errors} problem(s).`);
process.exit(errors ? 1 : 0);
