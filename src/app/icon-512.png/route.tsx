import { ImageResponse } from "next/og";

// The app icon at 512 px, for Add to Home Screen and install prompts outside iOS. The mark sits inside the
// central safe area, so it also works where the system crops icons to a circle.
export const dynamic = "force-static";

const DOTS: [number, number, number, string][] = [
  [25, 24, 9, "#338ced"], [40, 22, 6, "#e76624"], [45, 34, 5, "#9887ef"], [35, 43, 6, "#d28e05"],
  [21, 40, 5.5, "#00a888"], [50, 46, 3.5, "#e24d8b"], [26, 52, 3.5, "#eb6263"], [12, 31, 3, "#0aac23"],
];

export function GET() {
  const S = 512, k = (S * 0.8) / 64, o = S * 0.1;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "radial-gradient(circle at 50% 38%, #1c2230, #05060a 80%)" }}>
        {DOTS.map(([x, y, r, c]) => (
          <div key={c} style={{ position: "absolute", left: o + (x - r) * k, top: o + (y - r) * k, width: 2 * r * k, height: 2 * r * k, borderRadius: 999, background: c }} />
        ))}
      </div>
    ),
    { width: S, height: S },
  );
}
