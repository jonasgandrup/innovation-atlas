// Writes compact, line-per-person review sheets of the merged dataset for fact-checking.
// Usage: node scripts/export-review.mjs <outdir> <parts> [fromYear] [toYear] [--only <prefix,prefix>]
//   --only limits the sheets to records from data/raw files whose names start with one of the prefixes
//   (for example `--only africa,women` after a research round).
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const onlyAt = args.indexOf("--only");
const only = onlyAt >= 0 ? args.splice(onlyAt, 2)[1].split(",") : null;
const [outDir = "review", parts = "2", from = "-100000", to = "100000"] = args;

let ids = null;
if (only) {
  const raw = path.resolve("data/raw");
  ids = new Set(
    fs.readdirSync(raw)
      .filter((f) => f.endsWith(".json") && only.some((p) => f.startsWith(`${p}-`)))
      .flatMap((f) => JSON.parse(fs.readFileSync(path.join(raw, f), "utf8")).map((r) => r.id)),
  );
}

const data = JSON.parse(fs.readFileSync("public/data/innovations.json", "utf8"));
const lines = [];
for (const r of data) {
  if (r.year < +from || r.year > +to) continue;
  if (ids && !ids.has(r.id)) continue;
  for (const p of r.people) {
    const bp = p.birthplace ? `${p.birthplace.place}, ${p.birthplace.iso2}` : "—";
    lines.push([r.id, r.year, r.title, p.name, p.born ?? "", p.ethnicity, `${p.heritage.place}, ${p.heritage.iso2} (${p.heritage.precision})`, bp, `${r.location.place}, ${r.location.iso2}`, p.heritageNote ?? ""].join(" | "));
  }
}
fs.mkdirSync(outDir, { recursive: true });
const n = +parts, size = Math.ceil(lines.length / n);
const header = "id | year | innovation | person | born | ethnicity | heritage (precision) | birthplace | where made | note";
for (let i = 0; i < n; i++) {
  const chunk = lines.slice(i * size, (i + 1) * size);
  fs.writeFileSync(path.join(outDir, `review-${i + 1}.txt`), header + "\n" + chunk.join("\n") + "\n");
  console.log(`review-${i + 1}.txt: ${chunk.length} lines`);
}
