import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";
import { SPLASHES } from "@/lib/splash";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Innovation Atlas",
  description: SITE_DESCRIPTION,
  applicationName: "Innovation Atlas",
  authors: [{ name: "Jonas Gandrup", url: "https://jonasgandrup.com" }],
  creator: "Jonas Gandrup",
  appleWebApp: {
    capable: true,
    title: "Atlas",
    statusBarStyle: "black-translucent",
    startupImage: SPLASHES.map((s) => ({ url: `/splash/${s.file}`, media: s.media })),
  },
  // all drawn at build time from the mark in lib/mark.ts (app/icon.svg/, app/favicon.ico/, app/apple-touch-icon.png/)
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Innovation Atlas",
    description: SITE_DESCRIPTION,
    siteName: "Innovation Atlas",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Innovation Atlas: a world map of inventions, coloured by the heritage of the people behind them" }],
  },
  twitter: { card: "summary_large_image", title: "Innovation Atlas", description: SITE_DESCRIPTION, images: ["/og.png"] },
  // tells the app that share pages (/i/<id>, /at/<place>, /tour/<id>) exist; package-artifact turns this off for the single-page build
  other: { "atlas:pages": "1" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

// On iPhone and iPad, text follows the Dynamic Type size chosen in Settings, as native apps do: the system body
// style is 17pt at the default size, so the page's root size scales by body/17 (kept within what the layout holds).
const DYNAMIC_TYPE = `(function(){try{var n=navigator;if(!/iP(hone|ad|od)/.test(n.userAgent)&&!(n.maxTouchPoints>1&&/Mac/.test(n.platform)))return;var r=document.documentElement;function f(){var d=document.createElement("div");d.style.cssText="font:-apple-system-body;position:absolute;visibility:hidden";r.appendChild(d);var px=parseFloat(getComputedStyle(d).fontSize);d.remove();if(px>0)r.style.fontSize=16*Math.min(1.35,Math.max(0.85,px/17))+"px"}f();document.addEventListener("visibilitychange",function(){if(!document.hidden)f()})}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // the Dynamic Type script sets the root font size before React hydrates: the DOM wins
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: DYNAMIC_TYPE }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* Inter for non-Apple platforms; Apple devices use SF Pro via the system font stack. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..700&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
