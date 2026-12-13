import type { NextConfig } from "next";

// Static export for GitHub Pages (project site lives under /openAI_workshop).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/openAI_workshop";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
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
