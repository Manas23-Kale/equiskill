import { existsSync, readdirSync } from "node:fs";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Which team photos exist, so the page can show initials for the rest.
  env: { TEAM_PHOTOS: existsSync("public/team") ? readdirSync("public/team").join(",") : "" },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  headers: () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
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
