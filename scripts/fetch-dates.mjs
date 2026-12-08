// Looks up exact dates and missing birth years on Wikidata, from the Wikipedia articles the records link to.
// - data/sources/dates.json { id: "YYYY-MM-DD" }: the day an innovation happened, when Wikidata records it to the
//   day (first flight, launch, publication, opening…), in the Gregorian calendar and in the record's own year;
//   else when the lead of its Wikipedia article gives exactly one full date in that year.
//   A Wikidata day is kept only when the record's own Wikipedia article (text or infobox) gives the same day.
//   Items about a person are skipped: a person's article stands in for many records and its dates are theirs.
//   data/sources/date-fixes.json then sets or removes dates by hand, each with its reason: mostly records whose
//   article is about a craft or object while the record is one event in its life (a landing, not the launch).
// - data/corrections/wikidata-born.json: birth and death years for credited people the atlas had without one
//   (from 1400 on: earlier ones are mostly estimates).
// Run after `npm run data`, then run `npm run data` again; safe to re-run.
import fs from "node:fs";
import path from "node:path";

const API = "https://www.wikidata.org/w/api.php";
const UA = "InnovationAtlas/1.0 (static site build script)";
const DATES_OUT = path.resolve("data/sources/dates.json");
const BORN_OUT = path.resolve("data/corrections/wikidata-born.json");

const data = JSON.parse(fs.readFileSync(path.resolve("public/data/innovations.json"), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

async function get(params) {
  const url = `${API}?${new URLSearchParams({ format: "json", ...params })}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(1500 * 2 ** attempt); continue; }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`gave up: ${url}`);
}

/** Wikidata items for English Wikipedia titles: title → claims. */
async function itemsFor(titles) {
  const out = new Map();
  for (const part of chunk([...titles], 50)) {
    const j = await get({ action: "wbgetentities", sites: "enwiki", titles: part.join("|"), props: "claims|sitelinks", sitefilter: "enwiki" });
    for (const e of Object.values(j.entities ?? {})) {
      const t = e.sitelinks?.enwiki?.title;
      if (t && e.claims) out.set(t, e.claims);
    }
    await sleep(120);
  }
  return out;
}

const GREGORIAN = "http://www.wikidata.org/entity/Q1985727";
/** The values of a time property, best rank first: { y, m, d, precision }. */
function times(claims, prop) {
  const list = (claims[prop] ?? []).filter((c) => c.rank !== "deprecated" && c.mainsnak?.datavalue?.value?.time);
  list.sort((a, b) => (b.rank === "preferred") - (a.rank === "preferred"));
  return list.map((c) => {
    const v = c.mainsnak.datavalue.value;
    const m = v.time.match(/^([+-])(\d+)-(\d\d)-(\d\d)/);
    return { y: (m[1] === "-" ? -1 : 1) * Number(m[2]), m: Number(m[3]), d: Number(m[4]), precision: v.precision, gregorian: v.calendarmodel === GREGORIAN };
  });
}
const isHuman = (claims) => (claims.P31 ?? []).some((c) => c.mainsnak?.datavalue?.value?.id === "Q5");

// in order of how directly each says "when it happened"
const DATE_PROPS = [
  "P575", // time of discovery or invention
  "P606", // first flight
  "P619", // UTC date of spacecraft launch
  "P1191", // date of first performance
  "P585", // point in time
  "P577", // publication date
  "P1619", // date of official opening
  "P729", // service entry
  "P571", // inception
];

const recTitles = new Set(data.filter((r) => r.wiki).map((r) => r.wiki));
const missing = [];
for (const r of data) {
  if (r.attribution === "culture") continue;
  for (const p of r.people) if (p.born == null && p.wiki) missing.push({ id: r.id, p });
}
const titles = new Set([...recTitles, ...missing.map((x) => x.p.wiki)]);
console.log(`looking up ${titles.size} articles on Wikidata…`);
const items = await itemsFor(titles);

const dates = {};
const byProp = {};
for (const r of data) {
  const claims = r.wiki && items.get(r.wiki);
  if (!claims || isHuman(claims) || r.year < 1583) continue;
  for (const prop of DATE_PROPS) {
    // a launch date says nothing about a landing, a flyby or the photos taken months later
    if (prop === "P619" && /land|return|photograph|image|flyby|impact|orbit|sample|discover/i.test(r.title)) continue;
    const t = times(claims, prop).find((x) => x.precision >= 11 && x.gregorian && x.y === r.year);
    if (!t) continue;
    dates[r.id] = `${String(t.y).padStart(4, "0")}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`;
    byProp[prop] = (byProp[prop] ?? 0) + 1;
    break;
  }
}

// Second source, for records Wikidata has no day for: the lead of the record's own Wikipedia article, when it
// gives exactly one full date in the record's year ("On 17 December 1903 …"). Person articles are skipped.
const WIKI = "https://en.wikipedia.org/w/api.php";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DATE_RE = new RegExp(`\\b(?:(\\d{1,2}) (${MONTHS.join("|")}),? (\\d{4})|(${MONTHS.join("|")}) (\\d{1,2}),? (\\d{4}))\\b`, "g");
// Corroborate each Wikidata day against the article's wikitext: prose ("17 December 1903", "December 17, 1903")
// or an infobox template ("{{Start date|1903|12|17}}", "1903-12-17").
async function wikitext(titles) {
  const out = new Map();
  for (const part of chunk(titles, 10)) {
    let cont = {};
    for (let page = 0; page < 10; page++) {
      const url = `${WIKI}?${new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", titles: part.join("|"), format: "json", formatversion: "2", ...cont })}`;
      let j = null;
      for (let attempt = 0; attempt < 6 && !j; attempt++) {
        const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
        if (res.ok) j = await res.json();
        else await sleep(2000 * 2 ** attempt);
      }
      if (!j) throw new Error(`gave up on wikitext: ${part.join(", ")}`);
      for (const pg of j.query?.pages ?? []) {
        const c = pg.revisions?.[0]?.slots?.main?.content;
        if (c) out.set(pg.title, c);
      }
      if (!j.continue) break;
      cont = j.continue;
    }
    await sleep(250);
  }
  return out;
}
function mentions(raw, iso) {
  // "16&nbsp;October", "[[16 October]] [[1843]]" and "the 16th of October 1843" all count
  const text = raw.replace(/&nbsp;|\{\{nbsp\}\}|\u00a0/g, " ").replace(/\[\[|\]\]/g, "").replace(/(\d)(?:st|nd|rd|th) of /g, "$1 ");
  const [y, m, d] = iso.split("-").map(Number);
  const mon = MONTHS[m - 1];
  const pad = (n) => String(n).padStart(2, "0");
  return new RegExp(
    [`\\b${d}(?:st|nd|rd|th)? ${mon},? ${y}\\b`, `\\b${mon} ${d}(?:st|nd|rd|th)?,? ${y}\\b`, `\\b${y}-${pad(m)}-${pad(d)}\\b`, `\\|\\s*${y}\\s*\\|\\s*0?${m}\\s*\\|\\s*0?${d}\\s*[|}]`].join("|"),
  ).test(text);
}
const fromWikidata = Object.keys(dates);
const texts = await wikitext([...new Set(fromWikidata.map((id) => data.find((r) => r.id === id).wiki))]);
let uncorroborated = 0;
for (const id of fromWikidata) {
  const r = data.find((x) => x.id === id);
  const text = texts.get(r.wiki);
  if (text && mentions(text, dates[id])) continue;
  console.log(`  dropped ${id} ${dates[id]}: not in "${r.wiki}"`);
  delete dates[id];
  uncorroborated++;
}
byProp["dropped, not in the article"] = uncorroborated;

const leadFor = [...new Set(data.filter((r) => r.wiki && !dates[r.id] && r.year >= 1583 && r.yearLabel === String(r.year)).map((r) => r.wiki))]
  .filter((t) => { const c = items.get(t); return c && !isHuman(c); });
const leads = new Map();
for (const part of chunk(leadFor, 20)) {
  const url = `${WIKI}?${new URLSearchParams({ action: "query", prop: "extracts", exintro: "1", explaintext: "1", exlimit: "20", titles: part.join("|"), format: "json", formatversion: "2" })}`;
  const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
  if (!res.ok) { await sleep(2000); continue; }
  const j = await res.json();
  for (const pg of j.query?.pages ?? []) if (pg.extract) leads.set(pg.title, pg.extract);
  await sleep(120);
}
let fromLead = 0;
for (const r of data) {
  if (dates[r.id] || !r.wiki || r.year < 1583 || r.yearLabel !== String(r.year)) continue;
  const text = leads.get(r.wiki);
  if (!text) continue;
  const found = new Set();
  for (const m of text.matchAll(DATE_RE)) {
    const [d, mon, y] = m[1] ? [m[1], m[2], m[3]] : [m[5], m[4], m[6]];
    if (Number(y) !== r.year || Number(d) < 1 || Number(d) > 31) continue;
    found.add(`${y}-${String(MONTHS.indexOf(mon) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`);
  }
  if (found.size !== 1) continue;
  dates[r.id] = [...found][0];
  fromLead++;
}
byProp["Wikipedia lead"] = fromLead;

const FIXES = path.resolve("data/sources/date-fixes.json");
const ids = new Set(data.map((r) => r.id));
for (const f of fs.existsSync(FIXES) ? JSON.parse(fs.readFileSync(FIXES, "utf8")) : []) {
  if (!ids.has(f.id)) { console.log(`  date fix for unknown record ${f.id}`); continue; }
  if (f.date) dates[f.id] = f.date;
  else delete dates[f.id];
}

const born = [];
for (const { id, p } of missing) {
  const claims = items.get(p.wiki);
  if (!claims || !isHuman(claims)) continue;
  const b = times(claims, "P569").find((x) => x.precision >= 9);
  // earlier birth years on Wikidata are mostly scholars' estimates ("fl. 300 BC"), too loose for an age
  if (!b || b.y < 1400) continue;
  const d = times(claims, "P570").find((x) => x.precision >= 9);
  const set = { born: b.y, ...(p.died == null && d ? { died: d.y } : {}) };
  born.push({ id, person: p.name, set, reason: `Wikidata (${p.wiki}): born ${b.y}${set.died ? `, died ${set.died}` : ""}.` });
}

const sorted = Object.fromEntries(Object.entries(dates).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(DATES_OUT, JSON.stringify(sorted, null, 1) + "\n");
// the atlas already carries earlier fills, so keep them alongside any new ones
const before = fs.existsSync(BORN_OUT) ? JSON.parse(fs.readFileSync(BORN_OUT, "utf8")) : [];
const merged = [...before.filter((b) => !born.some((x) => x.id === b.id && x.person === b.person)), ...born];
fs.writeFileSync(BORN_OUT, JSON.stringify(merged, null, 2) + "\n");
console.log(`${Object.keys(dates).length} exact dates -> ${path.relative(process.cwd(), DATES_OUT)}`, byProp);
console.log(`${born.length} of ${missing.length} missing birth years filled (${merged.length} in all) -> ${path.relative(process.cwd(), BORN_OUT)}`);
