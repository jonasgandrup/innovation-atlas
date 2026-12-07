import { iconSvg } from "@/lib/mark";

// The browser-tab icon: the mark with its lights drawn larger, so they still read at 16 px.
export const dynamic = "force-static";

export function GET() {
  return new Response(iconSvg({ small: true }), { headers: { "Content-Type": "image/svg+xml" } });
}
