// Merges the research files in data/raw (or $RAW_DIR) into public/data/innovations.json.
// - assigns each person a heritage group (8 colour groups) from the heritage country code,
//   falling back to the ethnicity label for settler-colonial countries
// - removes duplicate innovations (same id, or same normalised title within 15 years)
// - prints a review report of fallbacks and suspicious records
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

const RAW = process.env.RAW_DIR || [path.resolve(process.cwd(), "data/raw"), path.resolve(process.cwd(), "../research/raw")].find((d) => fs.existsSync(d));
const OUT = path.resolve(process.cwd(), "public/data/innovations.json");

const G = {
  NW: "nw-europe", SE: "s-europe", EE: "e-europe", ME: "mena",
  AF: "ss-africa", SA: "s-asia", EA: "e-asia", AM: "americas-oceania",
};
const ISO = {
  [G.NW]: "GB IE FR BE NL LU DE AT CH LI MC DK SE NO FI IS FO GL IM JE GG",
  [G.SE]: "IT ES PT GR MT CY SM VA AD GI",
  [G.EE]: "PL CZ SK HU RO BG RS HR SI BA ME MK AL XK RU UA BY MD LT LV EE",
  [G.ME]: "IQ IR SY LB IL PS JO SA YE OM AE QA BH KW EG LY TN DZ MA EH SD TR AM GE AZ AF UZ TM TJ KZ KG",
  [G.AF]: "XA NG GH SN ML BF NE TD CM CF CG CD GA GQ AO ZM ZW MW MZ TZ KE UG RW BI ET ER DJ SO SS ZA NA BW LS SZ MG MU SC KM CV GM GW GN SL LR CI TG BJ MR ST",
  [G.SA]: "IN PK BD LK NP BT MV",
  [G.EA]: "CN JP KR KP MN TW HK MO VN TH LA KH MM MY SG ID PH BN TL",
  [G.AM]: "MX GT BZ HN SV NI CR PA CU HT DO JM PR TT BS BB CO VE EC PE BO PY UY CL AR BR GY SR GF FJ PG SB VU WS TO PF NC KI FM MH PW TV NR",
};
const isoToGroup = {};
for (const [g, list] of Object.entries(ISO)) for (const c of list.split(" ")) isoToGroup[c] = g;
// Settler countries: heritage should normally point elsewhere; decide from the ethnicity label.
const SETTLER = new Set(["US", "CA", "AU", "NZ"]);
// Ordered: the first matching rule wins. Colour follows an explicit ethnicity when it disagrees with the
// heritage country (e.g. an Andalusian Arab in Spain, a Byzantine Greek in Anatolia); the dot stays put.
const ETHNIC_RULES = [
  [/native american|american indian|indigenous|first nations|salish|kwakwaka|haida|tlingit|o'odham|tewa\b|thule|ngarrindjeri|gunditjmara|guaran|mapuche|pueblo|anasazi|hohokam|mississippian|cahokia|hopewell|iroquois|haudenosaunee|cherokee|navajo|lakota|ojibwe|inuit|yupik|aleut|māori|maori|aboriginal|torres strait|hawaiian|polynesian|micronesian|melanesian|mestizo|\bmaya|aztec|nahua|mexica|\binca|quechua|aymara|olmec|zapotec|mixtec|toltec|tiwanaku|moche|nazca|chimú|chimu|taíno|taino|guaraní|guarani|mapuche/i, G.AM],
  [/\barab|berber|amazigh|tunisian|algerian|moroccan|libyan|\bmoor|persian|iranian|\bturk|turco|ottoman|kurd|armenian|assyrian|egyptian|coptic|phoenician|carthaginian|babylonian|sumerian|akkadian|elamite|hittite|levantine|lebanese|syrian|iraqi|palestinian|jordanian|saudi|yemeni|hebrew|israelite|mizrahi|north african|central asian|uzbek|tajik|khwarazm|sogdian|bactrian|parthian|azerbaijani|azeri|georgian|afghan|pashtun|kazakh|kyrgyz|turkmen|nabataean|mesopotamian/i, G.ME],
  [/african|\bblack\b|yoruba|igbo|akan|ashanti|zulu|xhosa|hausa|fulani|mandinka|malian|ghanaian|nigerian|kenyan|ethiopian|amhara|tigray|agaw|aksumite|somali|swahili|nubian|kushite|bantu|shona|congolese|ugandan|tanzanian|senegalese|cameroonian|zimbabwean|malagasy|sudanese|surinamese|haitian|jamaican|trinidadian|barbadian|bahamian|afro-|creole/i, G.AF],
  [/\bindian\b|indo-|pakistani|bengali|bangladeshi|tamil|punjabi|gujarati|sindhi|telugu|marathi|kannad|malayali|kashmiri|sri lankan|sinhalese|nepali|bihari|rajput|odia|harappan|vedic|mauryan|gupta/i, G.SA],
  [/chinese|\bhan\b|japanese|korean|vietnamese|filipin|\bthai\b|khmer|\bmalay\b|malaysian|indonesian|javanese|balinese|taiwanese|mongol|tibetan|manchu|burmese|cantonese|hakka|singaporean|\bsilla|goryeo|joseon/i, G.EA],
  [/italian|sicilian|venetian|florentine|genoese|tuscan|lombard|neapolitan|\broman\b|etruscan|spanish|castilian|catalan|basque|galician|portuguese|greek|hellen|byzantine|maltese|cypriot|sardinian|andalusian/i, G.SE],
  [/polish|\brussian|ukrainian|hungarian|magyar|czech|bohemian|moravian|slovak|serbian|croatian|bosnian|slovene|slovenian|romanian|bulgarian|lithuanian|latvian|estonian|belarusian|moldovan|albanian|macedonian|montenegrin|slavic|baltic|tatar|soviet/i, G.EE],
  [/english|scottish|\bscots|irish|welsh|british|cornish|anglo|german|prussian|bavarian|saxon|swabian|dutch|flemish|frisian|french|breton|norman|walloon|belgian|swiss|austrian|danish|swedish|norwegian|finnish|icelandic|nordic|scandinavian|viking|norse|luxembourg|huguenot|celtic|gaulish/i, G.NW],
];

// Nationality words of settler societies say nothing about ancestry on their own.
const SETTLER_DEMONYM = /\b(south african|american|canadian|australian|new zealander|argentine|argentinian|brazilian|chilean|uruguayan|british|white)\b/gi;

/** Returns { g, strong } — strong when the match comes from the main label, not a parenthetical. */
function ethnicGroup(eth) {
  if (/jewish/i.test(eth)) return null; // Jewish diaspora: colour by the family's homeland country
  if (/african[- ]american|afro-/i.test(eth)) return { g: G.AF, strong: true };
  if (ETHNIC_RULES[0][0].test(eth)) return { g: G.AM, strong: true }; // Indigenous Americas & Oceania
  if (/gallo-roman|gaulish|celtic/i.test(eth)) return { g: G.NW, strong: true };
  const main = eth.replace(/\(.*?\)/g, " ").replace(SETTLER_DEMONYM, " ");
  const paren = (eth.match(/\((.*?)\)/g) || []).join(" ").replace(SETTLER_DEMONYM, " ");
  for (const [text, strong] of [[main, true], [paren, false]]) {
    const hits = [...new Set(ETHNIC_RULES.filter(([re]) => re.test(text)).map(([, g]) => g))];
    // a mixed label ("Norwegian-Japanese") can't override the heritage the researcher picked
    if (hits.length) return { g: hits[0], strong: strong && hits.length === 1 };
  }
  return null;
}

function groupFor(p) {
  const iso = p.heritage?.iso2;
  let eg = ethnicGroup(p.ethnicity || "");
  // "Jamaican (white Jamaican)": an English-, French- or Dutch-speaking Caribbean nationality stands for African descent only when nothing says otherwise
  if (eg?.g === G.AF && /\bwhite\b/i.test(p.ethnicity || "")) eg = null;
  const ig = iso && !SETTLER.has(iso) ? isoToGroup[iso] : null;
  if (ig && eg?.strong && eg.g !== ig) {
    // "Kenyan (English descent)": the parenthetical confirms the heritage country, so the nationality doesn't override it
    const paren = (p.ethnicity.match(/\((.*?)\)/g) || []).filter((t) => /descent|parent|ancestry|father|mother/i.test(t)).join(" ").replace(SETTLER_DEMONYM, " ");
    if (ETHNIC_RULES.some(([re, g]) => g === ig && re.test(paren))) return { group: ig, how: "iso (descent noted)" };
    return { group: eg.g, how: `override: ethnicity over heritage country ${iso} (${ig})` };
  }
  if (ig) return { group: ig, how: "iso" };
  if (eg) return { group: eg.g, how: `ethnicity (heritage country ${iso})` };
  return { group: G.NW, how: `DEFAULT (heritage country ${iso})` };
}

const norm = (s) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9+#]+/g, " ").replace(/\b(the|of|a|an|first)\b/g, "").trim();
const r2 = (n) => Math.round(n * 100) / 100;
const cleanPlace = (p) => p && ({ place: p.place, country: p.country, iso2: p.iso2, lat: r2(p.lat), lng: r2(p.lng), ...(p.precision ? { precision: p.precision } : {}) });

// Optional reviewed corrections: [{ id, person?, set?: {...}, remove?: true, reason }]
const CORR_SOURCES = [...new Set([path.resolve(process.cwd(), "data"), path.resolve(RAW, "..")])].flatMap((dir) => {
  const one = path.join(dir, "corrections.json");
  const many = path.join(dir, "corrections");
  return [
    ...(fs.existsSync(one) ? [one] : []),
    ...(fs.existsSync(many) ? fs.readdirSync(many).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(many, f)) : []),
  ];
});
// the project's own data/ wins over the research folder when both exist
const CORR_FILES = CORR_SOURCES.filter((f) => f.startsWith(path.resolve(process.cwd(), "data"))).length
  ? CORR_SOURCES.filter((f) => f.startsWith(path.resolve(process.cwd(), "data")))
  : CORR_SOURCES;
const corrections = CORR_FILES.flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const applyCorrections = (r) => {
  for (const c of corrections) {
    if (c.id !== r.id) continue;
    if (c.remove && !c.person) return null;
    if (c.person) {
      const p = r.people.find((x) => x.name === c.person);
      if (!p) { console.warn(`correction: no person "${c.person}" in ${c.id}`); continue; }
      if (c.remove) { r.people = r.people.filter((x) => x !== p); continue; }
      Object.assign(p, c.set);
    } else Object.assign(r, c.set);
  }
  return r.people.length ? r : null;
};

// Award tags for records that already exist: data/awards/*.json, [{ id, prize, year, laureates? }]
// women among the credited people, by exact name (data/people/women.json: [{ name, note }])
const WOMEN_FILE = path.resolve(RAW, "../people/women.json");
const women = new Set(fs.existsSync(WOMEN_FILE) ? JSON.parse(fs.readFileSync(WOMEN_FILE, "utf8")).map((w) => w.name) : []);
const womenSeen = new Set();

// verified Wikipedia article titles kept outside the research files: data/sources/records.json { id: title },
// data/sources/people.json { name: title }. A title set on a record or person itself wins.
const readMap = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
const wikiRecords = readMap(path.resolve(RAW, "../sources/records.json"));
const wikiPeople = readMap(path.resolve(RAW, "../sources/people.json"));

// exact dates from Wikidata (scripts/fetch-dates.mjs): data/sources/dates.json { id: "YYYY-MM-DD" }
const exactDates = readMap(path.resolve(RAW, "../sources/dates.json"));

// lineage and credit stories between records, data/links/:
// built-on.json [{ from, to, note }] (checked against Wikipedia by scripts/check-links.mjs) and
// credit.json [{ kind: "independent" | "contested", ids, people?, note }]
const LINKS_DIR = path.resolve(RAW, "../links");
const readList = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : []);
const builtOn = readList(path.join(LINKS_DIR, "built-on.json"));
const creditNotes = readList(path.join(LINKS_DIR, "credit.json"));

const AWARDS_DIR = path.resolve(RAW, "../awards");
const awardTags = fs.existsSync(AWARDS_DIR)
  ? fs.readdirSync(AWARDS_DIR).filter((f) => f.endsWith(".json")).sort().flatMap((f) => JSON.parse(fs.readFileSync(path.join(AWARDS_DIR, f), "utf8")))
  : [];
const tagsById = new Map();
for (const t of awardTags) tagsById.set(t.id, [...(tagsById.get(t.id) || []), { prize: t.prize, year: t.year, ...(t.laureates ? { laureates: t.laureates } : {}) }]);
const mergeAwards = (own = [], tags = []) => {
  const out = [];
  for (const a of [...own, ...tags]) {
    const prior = out.find((o) => o.prize === a.prize && o.year === a.year);
    if (prior) prior.laureates = [...new Set([...(prior.laureates || []), ...(a.laureates || [])])];
    else out.push({ prize: a.prize, year: a.year, ...(a.laureates?.length ? { laureates: [...a.laureates] } : {}) });
  }
  return out.sort((a, b) => a.year - b.year);
};

const files = fs.existsSync(RAW) ? fs.readdirSync(RAW).filter((f) => f.endsWith(".json")).sort() : [];
const all = [];
const corrected = []; // raw-schema records after corrections, re-validated below
const report = { files: files.length, fallbacks: [], dupes: [], skipped: [], conflicts: [] };
const byId = new Map(), byTitle = new Map();

for (const f of files) {
  let arr;
  try { arr = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8")); } catch (e) { report.skipped.push(`${f}: ${e.message}`); continue; }
  for (const raw of arr) {
    const r = raw?.id ? applyCorrections(structuredClone(raw)) : raw;
    if (!r) { report.skipped.push(`${f}: ${raw?.id} (removed by correction)`); continue; }
    if (!r?.id || !r.people?.length || !r.location) { report.skipped.push(`${f}: ${r?.id}`); continue; }
    const key = norm(r.title);
    const prior = byId.get(r.id) || (byTitle.get(key) || []).find((o) => Math.abs(o.year - r.year) <= 15);
    if (prior) { report.dupes.push(`${r.id} (${f}) ~ ${prior.id}`); continue; }
    corrected.push(r);
    const rec = {
      id: r.id, title: r.title, year: r.year, yearLabel: r.yearLabel,
      ...(exactDates[r.id] ? { date: exactDates[r.id] } : {}),
      category: r.category,
      summary: r.summary, attribution: r.attribution, location: cleanPlace(r.location),
      ...((r.wiki || wikiRecords[r.id]) ? { wiki: r.wiki || wikiRecords[r.id] } : {}),
      ...(r.sources?.length ? { sources: r.sources } : {}),
      ...((r.awards?.length || tagsById.has(r.id)) ? { awards: mergeAwards(r.awards, tagsById.get(r.id)) } : {}),
      people: r.people.map((p) => {
        const { group, how } = groupFor(p);
        const woman = r.attribution !== "culture" && women.has(p.name);
        if (woman) womenSeen.add(p.name);
        if (how !== "iso") report.fallbacks.push(`${r.id} / ${p.name}: "${p.ethnicity}" -> ${group} via ${how}`);

        return {
          name: p.name, born: p.born ?? null, died: p.died ?? null,
          ...(Number.isInteger(p.workYear) && p.workYear !== r.year ? { workYear: p.workYear } : {}),
          birthplace: p.birthplace ? cleanPlace(p.birthplace) : null,
          ethnicity: p.ethnicity, heritage: cleanPlace(p.heritage), group,
          ...(p.heritageNote ? { heritageNote: p.heritageNote } : {}),
          ...(woman ? { woman: true } : {}),
          ...((p.wiki || (r.attribution !== "culture" && wikiPeople[p.name])) ? { wiki: p.wiki || wikiPeople[p.name] } : {}),
        };
      }),
    };
    byId.set(rec.id, rec);
    byTitle.set(key, [...(byTitle.get(key) || []), rec]);
    all.push(rec);
  }
}
const unknownWomen = [...women].filter((n) => !womenSeen.has(n));
if (unknownWomen.length) report.skipped.push(...unknownWomen.map((n) => `women.json name not found in any record: "${n}"`));
const unknownTags = awardTags.filter((t) => !byId.has(t.id));
if (unknownTags.length) report.skipped.push(...unknownTags.map((t) => `award tag for unknown record "${t.id}" (${t.prize} ${t.year})`));

// corrections bypass the research validator, so re-validate the corrected records
const VALIDATOR = [path.resolve(process.cwd(), "data/validate.mjs"), path.resolve(RAW, "../validate.mjs")].find((f) => fs.existsSync(f));
if (corrections.length && VALIDATOR) {
  const tmp = path.join(os.tmpdir(), `atlas-corrected-${process.pid}.json`);
  fs.writeFileSync(tmp, JSON.stringify(corrected));
  const res = spawnSync(process.execPath, [VALIDATOR, tmp], { encoding: "utf8" });
  fs.rmSync(tmp, { force: true });
  if (res.status !== 0) {
    console.error("corrected records fail validation:\n" + res.stdout.replaceAll(tmp, "corrected"));
    process.exit(1);
  }
}
// attach lineage and credit notes; anything naming a record that isn't there is reported, not kept
for (const l of builtOn) {
  const from = byId.get(l.from), to = byId.get(l.to);
  if (!from || !to) { report.skipped.push(`built-on link ${l.from} -> ${l.to}: unknown record`); continue; }
  (to.builtOn ??= []).push({ id: from.id, note: l.note });
}
for (const c of creditNotes) {
  const recs = c.ids.map((id) => byId.get(id));
  if (recs.some((r) => !r)) { report.skipped.push(`credit note for unknown record in ${c.ids.join(", ")}`); continue; }
  for (const r of recs) {
    const people = c.people?.filter((n) => r.people.some((p) => p.name === n));
    (r.credit ??= []).push({
      kind: c.kind,
      note: c.note,
      ...(c.ids.length > 1 ? { with: c.ids.filter((id) => id !== r.id) } : {}),
      ...(people?.length ? { people } : {}),
    });
  }
}

all.sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
fs.writeFileSync(OUT, "[\n" + all.map((r) => JSON.stringify(r)).join(",\n") + "\n]\n");
const people = all.reduce((n, r) => n + r.people.length, 0);
const groups = {};
for (const r of all) for (const p of r.people) groups[p.group] = (groups[p.group] || 0) + 1;
if (corrections.length) console.log(`${corrections.length} corrections from ${CORR_FILES.map((f) => path.relative(process.cwd(), f)).join(", ")}`);
console.log(`${all.length} innovations, ${people} people from ${files.length} files -> ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
console.log("people per group:", groups);
const awarded = all.filter((r) => r.awards);
if (women.size) console.log(`${womenSeen.size} women among the credited people (data/people/women.json)`);
if (awarded.length) console.log(`${awarded.length} records carry awards (${awardTags.length} from data/awards tags)`);
if (report.dupes.length) console.log(`\n${report.dupes.length} duplicates dropped:\n  ` + report.dupes.join("\n  "));
if (report.fallbacks.length) console.log(`\n${report.fallbacks.length} group assignments not taken directly from the heritage country:\n  ` + report.fallbacks.join("\n  "));
if (report.conflicts.length) console.log(`\n${report.conflicts.length} ethnicity/heritage-country conflicts (review):\n  ` + report.conflicts.join("\n  "));
if (report.skipped.length) console.log(`\nskipped:\n  ` + report.skipped.join("\n  "));
