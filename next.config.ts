import type { NextConfig } from "next";
import { backendUrl } from "./src/lib/backend-url";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The paths of the API end with a slash. The redirect would send the body of
  // every request twice and break the upload of large files.
  skipTrailingSlashRedirect: true,
  experimental: {
    // Files of 10 MB and the rest of their request.
    proxyClientMaxBodySize: "11mb",
  },
  // Keeps the API on the origin of the site, as Nginx does in production.
  rewrites: async () => [
    {
      source: "/api/:path*",
      destination: `${backendUrl}/api/:path*/`,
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
