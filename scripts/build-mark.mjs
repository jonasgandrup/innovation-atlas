// Draws the app's mark, Earth at night, into src/lib/mark.json: a globe on a 64-unit grid whose lights are the
// atlas's own people. For each heritage group it lights the place on the visible side of the globe where most of that
// group's people come from, sized by how many. Run after `npm run data` (it is part of it), so the icon follows the data.
import fs from "node:fs";
import path from "node:path";
import { geoArea, geoDistance, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";

const world = JSON.parse(fs.readFileSync(path.resolve("node_modules/world-atlas/land-110m.json"), "utf8"));
const innovations = JSON.parse(fs.readFileSync(path.resolve("public/data/innovations.json"), "utf8"));
const land = feature(world, world.objects.land).features[0].geometry; // one MultiPolygon
// small islands vanish at icon size; dropping them keeps the mark light enough to ship with the launch screen
land.coordinates = land.coordinates.filter((poly) => geoArea({ type: "Polygon", coordinates: poly }) > 0.0004);

// Looking down on Africa, Europe and Asia, tilted north: where most of the atlas lives.
const CENTER = [42, 20];
const R = 22.5; // the globe's radius: a circle at the tile's centre
const proj = geoOrthographic().rotate([-CENTER[0], -CENTER[1]]).translate([32, 32]).scale(R).precision(0.1);
const path2 = geoPath(proj).digits(1);

// people by place (a 5° cell), per group
const cells = new Map();
for (const inv of innovations)
  for (const p of inv.people) {
    const h = p.heritage;
    if (!h || h.lat == null || !p.group) continue;
    if (geoDistance([h.lng, h.lat], CENTER) > 1.18) continue; // keep clear of the globe's edge
    const key = `${p.group}|${Math.round(h.lng / 5)}|${Math.round(h.lat / 5)}`;
    const c = cells.get(key) ?? { group: p.group, n: 0, lng: 0, lat: 0 };
    c.n++; c.lng += h.lng; c.lat += h.lat;
    cells.set(key, c);
  }
const best = new Map();
for (const c of cells.values()) if (!best.has(c.group) || c.n > best.get(c.group).n) best.set(c.group, c);
const max = Math.max(...[...best.values()].map((c) => c.n));
const lights = [...best.values()]
  .map((c) => {
    const [x, y] = proj([c.lng / c.n, c.lat / c.n]);
    return { group: c.group, x: +x.toFixed(2), y: +y.toFixed(2), r: +(1.45 + 1.15 * Math.sqrt(c.n / max)).toFixed(2), n: c.n };
  })
  .sort((a, b) => b.r - a.r); // big lights first, so small ones sit on top

// drop points closer than 0.3 units to the last one kept: invisible at any size the icon is drawn at
const simplify = (d) =>
  d.split("Z").filter(Boolean).map((ring) => {
    const pts = ring.slice(1).split("L").map((p) => p.split(",").map(Number));
    const kept = [pts[0]];
    for (const p of pts.slice(1)) if (Math.hypot(p[0] - kept.at(-1)[0], p[1] - kept.at(-1)[1]) > 0.3) kept.push(p);
    return kept.length > 2 ? "M" + kept.map((p) => p.join(",")).join("L") + "Z" : "";
  }).join("");
const out = { center: CENTER, radius: R, land: simplify(path2(land)), lights };
fs.writeFileSync(path.resolve("src/lib/mark.json"), JSON.stringify(out) + "\n");
console.log(`mark: ${lights.map((l) => `${l.group} ${l.n}`).join(", ")}`);
