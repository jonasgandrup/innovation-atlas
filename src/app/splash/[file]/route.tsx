import { ImageResponse } from "next/og";
import { markDataUrl } from "@/lib/mark-image";
import { LAUNCH_ICON, SPLASHES, SPLASH_THEMES } from "@/lib/splash";

// One launch image per device size and appearance (see lib/splash.ts), drawn at build time.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return SPLASHES.map((s) => ({ file: s.file }));
}

export async function GET(_req: Request, ctx: RouteContext<"/splash/[file]">) {
  const { file } = await ctx.params;
  const s = SPLASHES.find((x) => x.file === file);
  if (!s) return new Response("Not found", { status: 404 });
  const W = s.w * s.dpr, H = s.h * s.dpr, size = LAUNCH_ICON.size * s.dpr;
  const left = (W - size) / 2, top = H / 2 - LAUNCH_ICON.lift * s.dpr - size / 2;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: SPLASH_THEMES[s.theme] }}>
        <div style={{ position: "absolute", left, top, width: size, height: size, display: "flex", borderRadius: (size * 14) / 64, boxShadow: s.theme === "dark" ? `0 0 0 ${0.5 * s.dpr}px rgba(255,255,255,0.16), 0 ${4 * s.dpr}px ${14 * s.dpr}px rgba(0,0,0,0.5)` : `0 ${4 * s.dpr}px ${14 * s.dpr}px rgba(0,0,0,0.18)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG at build time */}
          <img src={markDataUrl({ lights: false })} width={size} height={size} alt="" />
        </div>
      </div>
    ),
    { width: W, height: H },
  );
}
