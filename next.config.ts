import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `next dev` would print what is sent to the login actions, and that includes passwords.
  logging: { serverFunctions: false },
  cacheComponents: true,
  partialPrefetching: true,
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
