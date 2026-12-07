import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "@/lib/site";

export const dynamic = "force-static";

// Lets the atlas be added to the Home Screen and open full screen, like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Innovation Atlas",
    short_name: "Atlas",
    description: SITE_DESCRIPTION,
    id: ".",
    start_url: ".",
    scope: ".",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
