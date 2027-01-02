import type { NextConfig } from "next";
import path from "path";
import { IMAGE_HOSTS, QUALITY } from "./src/lib/images";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  // Production runs the self-contained server from .next/standalone (see Dockerfile).
  output: "standalone",
  // Cache Components: cached data via "use cache" + cacheLife/cacheTag (see src/lib/server-api.ts).
  cacheComponents: true,
  // Rendered pages kept in memory. Next counts characters, not real memory: Assamese
  // text takes twice that. Raise it only together with --max-old-space-size in
  // docker-compose.prod.yml.
  cacheMaxMemorySize: 16 * 1024 * 1024,
  // "use cache" data: our own store, because Next's held a whole request per entry and
  // crashed the site (the file explains it). Next's own one is kept for `next dev`.
  ...(process.env.NODE_ENV === "production" && { cacheHandlers: { default: path.join(__dirname, "cache-handlers/memory.js") } }),
  // Pins the project root so Next doesn't walk up to an unrelated lockfile
  // (e.g. a stray bun.lock in the home directory) and misdetect a monorepo.
  experimental: {
    // Not inlineCss: measured 2 Jan 2027, no faster, and every page grew from 28 to 95 KB.
    // One picture at a time: resizing uses memory outside the heap (768 MB container).
    imgOptConcurrency: 1,
  },
  // Admin uploads, resized by src/lib/images.ts. Uploads get a new name each time,
  // so a resized copy never goes out of date.
  images: {
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname, pathname: "/images/**", search: "" })),
    qualities: [QUALITY],
    minimumCacheTTL: 31536000,
    maximumDiskCacheSize: 300_000_000,
    maximumRedirects: 0,
  },
  // Files in public/ keep their name when they change, so a month, not forever.
  // A changed logo needs a new file name to show at once.
  async headers() {
    return [{ source: "/brand/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }] }];
  },
  turbopack: {
    root: path.join(__dirname),
  },
};

// Sentry (Sitemaker Lab → classcourse-frontend). Source maps are uploaded only when
// SENTRY_AUTH_TOKEN is set at build time (CI secret), for readable stack traces.
export default withSentryConfig(nextConfig, {
  org: "sitemaker-lab-pr",
  project: "classcourse-frontend",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  silent: !process.env.CI,
});
