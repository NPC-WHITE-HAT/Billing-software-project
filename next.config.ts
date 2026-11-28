import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Hide the Next.js dev indicator ("N" symbol & issues overlay badge) */
  devIndicators: false,

  async headers() {
    return [
      {
        source: "/i/:token",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-store, max-age=0, must-revalidate",
          },
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
        ],
      },
    ];
  },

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
