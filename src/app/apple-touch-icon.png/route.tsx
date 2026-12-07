import { iconPng } from "@/lib/mark-image";

// The home-screen icon on iPhone and iPad: the mark (Earth at night, lit by the atlas's people) at 180 px.
export const dynamic = "force-static";

export function GET() {
  return iconPng(180);
}
