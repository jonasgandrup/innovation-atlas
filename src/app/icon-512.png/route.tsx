import { iconPng } from "@/lib/mark-image";

// The app icon at 512 px, for Add to Home Screen and install prompts outside iOS. The globe sits inside the central
// safe area, so it also works where the system crops icons to a circle.
export const dynamic = "force-static";

export function GET() {
  return iconPng(512);
}
