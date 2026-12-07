import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Innovation Atlas",
  description: SITE_DESCRIPTION,
  applicationName: "Innovation Atlas",
  appleWebApp: { title: "Atlas", statusBarStyle: "black-translucent" },
  // public/icon.svg for tabs; the PNGs are drawn at build time (app/apple-touch-icon.png/, app/og.png/)
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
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
