import type { NextConfig } from "next";

// One static, client-heavy page: Cache Components and partial prefetching
// add nothing here, so they stay off to keep prerendering simple.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // a second build folder for local checks, so they never touch the running review server's .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // lets the portal's public dev-server URL load dev assets and HMR
  allowedDevOrigins: process.env.DEV_ORIGIN_HOST ? [process.env.DEV_ORIGIN_HOST] : [],
  images: {
    // AVIF first (smallest), WebP for browsers without AVIF
    formats: ["image/avif", "image/webp"],
    // Next 16 only allows listed qualities; other values snap to the closest one
    qualities: [60, 75, 85],
  },
  turbopack: {
    rules: {
      // Tailwind runs on global CSS only. Renaming a *.module.css file through this
      // rule (as "*.css") would turn it into global CSS and empty its class map.
      "*.css": {
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
