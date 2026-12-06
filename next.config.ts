import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully static: the atlas is a client-side app that reads JSON from /public/data.
  output: "export",
  images: { unoptimized: true },
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
