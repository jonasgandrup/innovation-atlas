import { ImageResponse } from "next/og";
import { MARK_DOTS, MARK_BG } from "@/lib/brand";

// The app icon at 512 px, for Add to Home Screen and install prompts outside iOS. The mark sits inside the
// central safe area, so it also works where the system crops icons to a circle.
export const dynamic = "force-static";

const DOTS = MARK_DOTS;

export function GET() {
  const S = 512, k = (S * 0.8) / 64, o = S * 0.1;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: MARK_BG }}>
        {DOTS.map(([x, y, r, c]) => (
          <div key={c} style={{ position: "absolute", left: o + (x - r) * k, top: o + (y - r) * k, width: 2 * r * k, height: 2 * r * k, borderRadius: 999, background: c }} />
        ))}
      </div>
    ),
    { width: S, height: S },
  );
}
