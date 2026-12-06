// Precomputes the base map: Equal Earth projection fitted to a 1000-unit-wide canvas,
// a hexagonal grid of "land dots", a land outline path and interior country borders.
// Output: public/data/geo.json
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { geoEqualEarth, geoPath, geoContains } from "d3-geo";
import { feature, mesh } from "topojson-client";

const require = createRequire(import.meta.url);
const land50 = require("world-atlas/land-50m.json");
const countries110 = require("world-atlas/countries-110m.json");

const WIDTH = 1000;
const ROTATE = [-10, 0];
const NORTH = 83.5, SOUTH = -56.5;

const projection = geoEqualEarth().rotate(ROTATE).fitWidth(WIDTH, { type: "Sphere" });
const yTop = projection([10, NORTH])[1];
const yBot = projection([10, SOUTH])[1];
const [tx, ty] = projection.translate();
projection.translate([tx, ty - yTop]);
const HEIGHT = Math.ceil(yBot - yTop);

const landFeature = feature(land50, land50.objects.land);
// Drop Antarctica-only polygons for the outline.
const pathGen = geoPath(projection).digits(1);

// Hex grid of dots on land (centres tested in lon/lat space).
const STEP = 4.4;
const dots = [];
const rowH = STEP * Math.sqrt(3) / 2;
let row = 0;
for (let y = rowH / 2; y < HEIGHT; y += rowH, row++) {
  for (let x = (row % 2 ? STEP / 2 : 0) + STEP / 2; x < WIDTH; x += STEP) {
    const ll = projection.invert([x, y]);
    if (!ll || ll[1] < -56 || !Number.isFinite(ll[0])) continue;
    if (geoContains(landFeature, ll)) dots.push(+x.toFixed(1), +y.toFixed(1));
  }
}

const countriesFeature = feature(countries110, countries110.objects.countries);
const borders = mesh(countries110, countries110.objects.countries, (a, b) => a !== b);
const landNoAntarctica = { type: "FeatureCollection", features: countriesFeature.features.filter(f => f.properties.name !== "Antarctica") };

const out = {
  width: WIDTH,
  height: HEIGHT,
  projection: { rotate: ROTATE, scale: projection.scale(), translate: projection.translate() },
  dotStep: STEP,
  landDots: dots,
  landPath: pathGen(landNoAntarctica),
  bordersPath: pathGen(borders),
};
const file = path.join(process.cwd(), "public/data/geo.json");
fs.writeFileSync(file, JSON.stringify(out));
console.log(`geo.json: ${WIDTH}x${HEIGHT}, ${dots.length / 2} land dots, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
