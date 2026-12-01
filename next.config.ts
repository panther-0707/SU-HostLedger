import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Booking exports can be a few MB for busy hosts.
    serverActions: { bodySizeLimit: "4mb" },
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
