// Audits the merged dataset (public/data/innovations.json) for problems the schema validator can't see:
// - heritage in a settler country (US, CA, AU, NZ) for someone who isn't Indigenous there
// - likely duplicate innovations under different ids or titles
// - the same person described inconsistently across records (birth year, birthplace, heritage)
// Usage: node scripts/audit-data.mjs   (exit code 1 if any heritage-rule violations)
import fs from "node:fs";

const data = JSON.parse(fs.readFileSync("public/data/innovations.json", "utf8"));
const SETTLER = new Set(["US", "CA", "AU", "NZ"]);
const INDIGENOUS = /indigenous|native|navajo|diné|cherokee|ojibwe|lakota|aborigin|torres strait|maori|māori|hawaiian|inuit|first nations|puebl|hopi|iroquois|haudenosaunee|polynesian|cree|mohawk|apache|yupik|métis|metis/i;

const violations = [];
for (const r of data)
  for (const p of r.people)
    if (SETTLER.has(p.heritage.iso2) && p.group !== "americas-oceania" && !INDIGENOUS.test(p.ethnicity)) violations.push(`${r.id} / ${p.name}: "${p.ethnicity}" heritage ${p.heritage.iso2}`);

// near-duplicates: shared significant title words, or a shared person plus overlapping words, within 40 years
const STOP = new Set(["theory", "first", "discovery", "invention", "method", "machine", "early", "system", "process", "modern", "ancient", "with", "from", "early", "development", "programming", "language", "codes", "effect", "frameworks", "home", "magnet", "steel"]);
const words = (s) => new Set(s.toLowerCase().replace(/\(.*?\)/g, " ").split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w)));
// pairs a person has checked and found to be separate innovations
const REVIEWED = new Set([
  "toyoda-power-loom|toyoda-automatic-loom", "telegraphone|magnetic-tape", "hamming-codes|bch-codes", "instant-noodles|cup-noodles",
  "mammalian-ivf-rabbits|ivf", "home-video-game-console|channel-f-cartridge-console", "quantum-hall-effect|fractional-quantum-hall-effect",
  "vitamin-a-structure|vitamin-b12-structure", "vitamin-c-structure-synthesis|vitamin-b12-structure", "tobacco-mosaic-virus-crystallisation|tobacco-mosaic-virus-structure",
  "molecular-orbital-theory|frontier-orbital-theory", "protein-3d-structure|protein-nmr-structure", "hepatitis-b-virus|hepatitis-c-virus", "palm-microscopy|storm-microscopy",
  "four-stroke-engine|two-stroke-engine", "superfluidity|superfluid-helium-3", "neutrino-detection-cowan-reines|solar-neutrinos-homestake",
  "rabies-vaccine|semple-rabies-vaccine",
  "abo-blood-groups|blood-group-inheritance",
  "autojektor-brukhonenko|heart-lung-machine",
  "ibm-system-360|famicom",
  "nickel-cadmium-battery|nickel-iron-battery",
  "ozone-layer-discovery|chapman-ozone-cycle",
]);
const dupes = [];
for (let i = 0; i < data.length; i++) {
  const a = data[i], wa = words(a.title), pa = new Set(a.people.map((p) => p.name));
  for (let j = i + 1; j < data.length; j++) {
    const b = data[j];
    if (Math.abs(a.year - b.year) > 40) continue;
    const wb = words(b.title);
    const inter = [...wa].filter((w) => wb.has(w)).length;
    const jac = inter / Math.max(1, new Set([...wa, ...wb]).size);
    const shared = a.attribution !== "culture" && b.people.some((p) => pa.has(p.name));
    if (REVIEWED.has(`${a.id}|${b.id}`) || REVIEWED.has(`${b.id}|${a.id}`)) continue;
    if (jac >= 0.6 || (shared && jac >= 0.34)) dupes.push(`${a.year} ${a.id} "${a.title}"  ~  ${b.year} ${b.id} "${b.title}"`);
  }
}

// one person, several records: facts should agree
const byName = new Map();
for (const r of data)
  for (const p of r.people) {
    if (r.attribution === "culture") continue;
    if (!byName.has(p.name)) byName.set(p.name, []);
    byName.get(p.name).push({ id: r.id, p });
  }
const inconsistent = [];
for (const [name, list] of byName) {
  if (list.length < 2) continue;
  const field = (f) => new Set(list.map(({ p }) => f(p)));
  const born = field((p) => p.born ?? "?");
  const bp = field((p) => p.birthplace?.iso2 ?? "?");
  const her = field((p) => p.heritage.iso2);
  const issues = [born.size > 1 && `born ${[...born].join("/")}`, bp.size > 1 && `birthplace ${[...bp].join("/")}`, her.size > 1 && `heritage ${[...her].join("/")}`].filter(Boolean);
  if (issues.length) inconsistent.push(`${name} (${list.map((x) => x.id).join(", ")}): ${issues.join("; ")}`);
}

const section = (title, items) => console.log(`\n${title}: ${items.length}${items.length ? "\n  " + items.join("\n  ") : ""}`);
console.log(`${data.length} innovations audited`);
section("Heritage-rule violations (settler country, not Indigenous)", violations);
section("Possible duplicate innovations", dupes);
section("People described inconsistently across records", inconsistent);
process.exit(violations.length ? 1 : 0);
