// Turns the static export in out/ into a self-contained folder (artifact/) that works from any
// sub-path: rewrites absolute /_next/ asset URLs to relative ones and keeps only what the page uses.
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve("out");
const DEST = path.resolve("artifact");
fs.rmSync(DEST, { recursive: true, force: true });
fs.mkdirSync(DEST, { recursive: true });

// Hosts may reserve names starting with "_", so /_next/ becomes ./assets/.
const rel = (s) =>
  s
    .replaceAll('"/_next/', '"./assets/')
    .replaceAll("'/_next/", "'./assets/")
    .replaceAll("(/_next/", "(./assets/")
    .replaceAll('\\"/_next/', '\\"./assets/')
    .replaceAll('"/icon.svg', '"./icon.svg')
    .replaceAll('"/favicon.ico', '"./favicon.ico')
    .replaceAll('"/apple-touch-icon.png', '"./apple-touch-icon.png')
    .replaceAll('"/manifest.webmanifest', '"./manifest.webmanifest');

let html = fs.readFileSync(path.join(OUT, "index.html"), "utf8");
// the /i/<id> share pages aren't copied, so the app shares plain links instead
html = rel(html).replace('<meta name="atlas:pages" content="1"/>', '<meta name="atlas:pages" content="0"/>');
// iPhone launch images are for the atlas added to the Home Screen from its own site; the single page goes without
// (only iOS ever fetches them, and only when adding to the Home Screen, so the copy left in the page payload is harmless)
html = html.replace(/<link[^>]*rel="apple-touch-startup-image"[^>]*>/g, "");
fs.writeFileSync(path.join(DEST, "index.html"), html);

const copyDir = (src, dst, transform) => {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    const s = path.join(src, f), d = path.join(dst, f);
    if (f.startsWith("_")) continue; // build manifests: unused by the app router, and "_" names may be reserved
    if (fs.statSync(s).isDirectory()) copyDir(s, d, transform);
    else if (transform && /\.(js|css)$/.test(f)) fs.writeFileSync(d, transform(fs.readFileSync(s, "utf8")));
    else fs.copyFileSync(s, d);
  }
};
copyDir(path.join(OUT, "_next/static"), path.join(DEST, "assets/static"), rel);
for (const f of ["icon.svg", "favicon.ico", "apple-touch-icon.png", "manifest.webmanifest"]) fs.copyFileSync(path.join(OUT, f), path.join(DEST, f));
copyDir(path.join(OUT, "data"), path.join(DEST, "data"));

const files = [];
const walk = (d) => {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else files.push(path.relative(DEST, p));
  }
};
walk(DEST);
const size = files.reduce((n, f) => n + fs.statSync(path.join(DEST, f)).size, 0);
console.log(`artifact/: ${files.length} files, ${(size / 1024).toFixed(0)} KB`);
fs.writeFileSync(path.join(DEST, "..", "artifact-files.json"), JSON.stringify(files, null, 2));
