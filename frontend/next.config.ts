import type { NextConfig } from "next";
import path from "path";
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
