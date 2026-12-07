import { ImageResponse } from "next/og";

// The home-screen icon on iPhone and iPad: the same mark as icon.svg, drawn at 180 px.
const size = { width: 180, height: 180 };
export const dynamic = "force-static";

const DOTS: [number, number, number, string][] = [
  [25, 24, 9, "#338ced"], [40, 22, 6, "#e76624"], [45, 34, 5, "#9887ef"], [35, 43, 6, "#d28e05"],
  [21, 40, 5.5, "#00a888"], [50, 46, 3.5, "#e24d8b"], [26, 52, 3.5, "#eb6263"], [12, 31, 3, "#0aac23"],
];

export function GET() {
  const k = 180 / 64;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "radial-gradient(circle at 50% 38%, #1c2230, #05060a 80%)" }}>
        {DOTS.map(([x, y, r, c]) => (
          <div key={c} style={{ position: "absolute", left: (x - r) * k, top: (y - r) * k, width: 2 * r * k, height: 2 * r * k, borderRadius: 999, background: c }} />
        ))}
      </div>
    ),
    size,
  );
}
