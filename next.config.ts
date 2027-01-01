import type { NextConfig } from "next";
import { backendUrl } from "./src/lib/backend-url";

// What a page may load. Next.js puts scripts into prerendered pages, which cannot
// carry a nonce, so inline scripts stay allowed.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  // The second one is the chat on a developer's computer, see `chat-socket.ts`.
  "connect-src 'self' ws://localhost:8000",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Django sets its own for the API.
  headers: async () => [
    {
      source: "/((?!api/).*)",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "same-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
        },
      ],
    },
  ],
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
