import { ImageResponse } from "next/og";
import { MARK_DOTS, MARK_BG } from "@/lib/brand";

// The home-screen icon on iPhone and iPad: the same mark as icon.svg, drawn at 180 px.
const size = { width: 180, height: 180 };
export const dynamic = "force-static";

const DOTS = MARK_DOTS;

export function GET() {
  const k = 180 / 64;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: MARK_BG }}>
        {DOTS.map(([x, y, r, c]) => (
          <div key={c} style={{ position: "absolute", left: (x - r) * k, top: (y - r) * k, width: 2 * r * k, height: 2 * r * k, borderRadius: 999, background: c }} />
        ))}
      </div>
    ),
    size,
  );
}
