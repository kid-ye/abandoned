import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // the dev badge sits on top of the rail's theme button
  // End-to-end tests build and serve from their own folder (npm run build:test / start:test), so they never
  // overwrite the dev server's .next while it's running.
  distDir: process.env.npm_lifecycle_event?.endsWith(':test') ? '.next-test' : '.next',
  // The data files change only when the pipeline reruns: browsers keep them an hour, a CDN a day.
  async headers() {
    // meta.json is always revalidated; the app asks for every other file as ?v=<build id>, so a rebuild can't mix files.
    return [
      { source: '/data/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' }] },
      { source: '/data/meta.json', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};

export default nextConfig;
