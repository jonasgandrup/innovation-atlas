// Checks "built on" links between records and writes the ones that hold up to data/links/built-on.json.
// Reads drafts from data/links/built-on-*.json (and the current built-on.json, so a re-run re-checks it).
// A link is kept when:
// - both records exist, they aren't the same record, and the earlier one is no later than the one built on it;
// - Wikipedia backs it: one record's article links to the other's (redirects resolved). Where that can't settle it
//   (a record has no article of its own, or both share one), the articles of the people credited stand in for the
//   record: the link holds if an article on one side links to one on the other. Articles both sides share don't
//   count. Links with nothing left to check on a side are dropped.
// Drafts are removed once merged. Run after `npm run data`, then run `npm run data` again; safe to re-run.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const API = "https://en.wikipedia.org/w/api.php";
const UA = "InnovationAtlas/1.0 (static site build script)";
const DIR = path.resolve("data/links");
const OUT = path.join(DIR, "built-on.json");
const CACHE = path.join(os.tmpdir(), "innovation-atlas-wiki-links.json");

const data = JSON.parse(fs.readFileSync(path.resolve("public/data/innovations.json"), "utf8"));
const byId = new Map(data.map((r) => [r.id, r]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(params) {
  const url = `${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(1500 * 2 ** attempt); continue; }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`gave up: ${url}`);
}

// every article an article links to, with redirects followed to the article they land on
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};
async function linksOf(title) {
  if (cache[title]) return new Set(cache[title]);
  const out = new Set();
  let cont = {};
  for (let page = 0; page < 20; page++) {
    const j = await get({ action: "query", generator: "links", titles: title, gplnamespace: "0", gpllimit: "max", redirects: "1", ...cont });
    for (const p of j.query?.pages ?? []) out.add(p.title);
    if (!j.continue) break;
    cont = j.continue;
    await sleep(80);
  }
  cache[title] = [...out];
  await sleep(200);
  return out;
}

const drafts = fs.readdirSync(DIR).filter((f) => /^built-on-.+\.json$/.test(f));
const proposed = [...(fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : []), ...drafts.flatMap((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")))];

const seen = new Set();
const kept = [], dropped = { unknown: 0, order: 0, unverifiable: 0, unlinked: 0, dupe: 0 };
const titles = new Set();
const candidates = [];
const articles = (r) => new Set([r.wiki, ...r.people.map((p) => p.wiki)].filter(Boolean));
for (const l of proposed) {
  const key = `${l.from}>${l.to}`;
  if (seen.has(key)) { dropped.dupe++; continue; }
  seen.add(key);
  const a = byId.get(l.from), b = byId.get(l.to);
  if (!a || !b || a === b) { dropped.unknown++; continue; }
  if (a.year > b.year) { dropped.order++; continue; }
  const direct = a.wiki && b.wiki && a.wiki !== b.wiki;
  const A = articles(a), B = articles(b);
  for (const t of [...A]) if (B.has(t)) { A.delete(t); B.delete(t); }
  if (!direct && (!A.size || !B.size)) { dropped.unverifiable++; continue; }
  for (const t of direct ? [a.wiki, b.wiki] : [...A, ...B]) titles.add(t);
  candidates.push({ l, a, b, A, B, direct });
}
console.log(`${proposed.length} proposed, checking ${candidates.length} against ${titles.size} Wikipedia articles…`);
let n = 0;
for (const t of titles) {
  await linksOf(t);
  if (++n % 100 === 0) { console.log(`  ${n}/${titles.size}`); fs.writeFileSync(CACHE, JSON.stringify(cache)); }
}
fs.writeFileSync(CACHE, JSON.stringify(cache));
const linked = async (x, y) => (await linksOf(x)).has(y) || (await linksOf(y)).has(x);
let viaPeople = 0;
for (const { l, a, b, A, B, direct } of candidates) {
  let ok = direct && (await linked(a.wiki, b.wiki));
  if (!ok && !direct) {
    for (const x of A) { for (const y of B) if (await linked(x, y)) { ok = true; break; } if (ok) break; }
    if (ok) viaPeople++;
  }
  if (ok) kept.push({ from: l.from, to: l.to, note: String(l.note ?? "").trim() });
  else dropped.unlinked++;
}
console.log(`${viaPeople} of them checked through the people's articles`);
kept.sort((x, y) => x.to.localeCompare(y.to) || x.from.localeCompare(y.from));
fs.writeFileSync(OUT, "[\n" + kept.map((l) => "  " + JSON.stringify(l)).join(",\n") + "\n]\n");
for (const f of drafts) fs.rmSync(path.join(DIR, f));
console.log(`${kept.length} links kept -> ${path.relative(process.cwd(), OUT)}; dropped:`, dropped);
