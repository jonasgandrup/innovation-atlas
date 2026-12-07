import { ImageResponse } from "next/og";
import { geoEqualEarth } from "d3-geo";
import { siteData } from "@/lib/site";
import { HERITAGE_DARK } from "@/lib/brand";
import { markDataUrl } from "@/lib/mark-image";

// The link preview for the atlas: the real map, every person a dot in their heritage colour.
const size = { width: 1200, height: 630 };
export const dynamic = "force-static";

const COLORS: Record<string, string> = HERITAGE_DARK;

export function GET() {
  const { geo, innovations } = siteData();
  const proj = geoEqualEarth().rotate(geo.projection.rotate).scale(geo.projection.scale).translate(geo.projection.translate);
  // the map sits low and right, leaving the top left (over the Pacific) for the title
  const k = 1.08, ox = 1200 - geo.width * k + 10, oy = 630 - geo.height * k + 6;
  const land: string[] = [];
  for (let i = 0; i < geo.landDots.length; i += 2)
    land.push(`<circle cx="${(ox + geo.landDots[i] * k).toFixed(1)}" cy="${(oy + geo.landDots[i + 1] * k).toFixed(1)}" r="1.5"/>`);
  // people as dots, spread in a small sunflower around their heritage so places read as clusters
  const byPlace = new Map<string, { x: number; y: number; c: string[] }>();
  for (const inv of innovations)
    for (const p of inv.people) {
      const xy = proj([p.heritage.lng, p.heritage.lat]);
      if (!xy) continue;
      const key = `${Math.round(xy[0] * 1.5)},${Math.round(xy[1] * 1.5)}`;
      const e = byPlace.get(key) ?? { x: xy[0], y: xy[1], c: [] };
      e.c.push(COLORS[p.group] ?? "#999");
      byPlace.set(key, e);
    }
  const people: string[] = [];
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  for (const { x, y, c } of byPlace.values())
    c.forEach((col, j) => {
      const r = Math.sqrt(j) * 3.1;
      people.push(`<circle cx="${(ox + x * k + r * Math.cos(j * GOLDEN)).toFixed(1)}" cy="${(oy + y * k + r * Math.sin(j * GOLDEN)).toFixed(1)}" r="1.45" fill="${col}"/>`);
    });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><g fill="#3a3d45">${land.join("")}</g>${people.join("")}</svg>`;
  const nPeople = innovations.reduce((n, i) => n + i.people.length, 0);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "radial-gradient(circle at 50% 40%, #12151c, #000 75%)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG at build time */}
        <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={1200} height={630} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
        <div style={{ position: "absolute", left: 60, top: 44, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG at build time */}
            <img src={markDataUrl()} width={84} height={84} alt="" style={{ borderRadius: 19, boxShadow: "0 4px 18px rgba(0,0,0,0.6)" }} />
            <div style={{ fontSize: 76, color: "#f5f5f7", letterSpacing: -2.5 }}>Innovation Atlas</div>
          </div>
          <div style={{ marginTop: 2, marginLeft: 110, fontSize: 30, color: "#a1a1a6", letterSpacing: -0.5 }}>
            {`${innovations.length.toLocaleString("en-US")} inventions · ${nPeople.toLocaleString("en-US")} people, by heritage`}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
