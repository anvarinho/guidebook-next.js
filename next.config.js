/** @type {import('next').NextConfig} */
const { PHASE_DEVELOPMENT_SERVER } = require("next/constants");
const path = require("node:path");
const legacyRedirects = require("./legacy-redirects.json");

const contentSecurityPolicy = [
  "default-src 'self'",
  // No 'unsafe-inline': with experimental.externalBrowserRuntime (Next 16.5) Next no longer
  // inlines bootstrap or Flight scripts; the only inline <script>s left are JSON-LD data blocks,
  // which browsers never execute. Re-enabling Analytics.tsx needs its inline init moved to a file.
  "script-src 'self' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "frame-src https://www.google.com https://www.youtube.com https://www.youtube-nocookie.com",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
].join('; ');

const nextConfig = {
  turbopack: {
    resolveAlias: {
      // Next's polyfill-module ships Array.at/flat, Object.hasOwn, etc. that every supported browser already has.
      '../build/polyfills/polyfill-module': './src/lib/polyfill-module-lite.js',
    },
  },
  // 'use cache' entries live on disk (cache-handlers/disk.cjs) and are served stale while they
  // refresh, instead of the built-in in-memory LRU that drops them at `revalidate` and refetched
  // the content API in the foreground every minute (429s at the API's 300/min limit).
  cacheHandlers: { default: require.resolve("./cache-handlers/disk.cjs") },
  // Still bounds Next's in-memory page (ISR) cache; 'use cache' no longer counts against it.
  cacheMaxMemorySize: 64 * 1024 * 1024,
  // A build page may wait out the content API's 60 s rate-limit window (see contentApi.ts).
  staticPageGenerationTimeout: 300,
  // Cache Components: data is cached with 'use cache' + cacheLife instead of route-level
  // `revalidate`. Partial Prefetching makes <Link> prefetch each route's static App Shell.
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // Public content pages: refresh after two minutes to reduce background API bursts. `expire` keeps
    // serving stale pages (and refreshing in the background) instead of blocking on the API.
    content: { stale: 60, revalidate: 120, expire: 31536000 },
    // Shared listings retain the same edit invalidation tags as detail pages.
    catalog: { stale: 60, revalidate: 300, expire: 31536000 },
    // Sitemaps and OG cards: hourly, as before.
    sitemap: { stale: 300, revalidate: 3600, expire: 31536000 },
  },
  compress: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // Keep prerendering, inline artwork, maps, and analytics working.
          { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'" },
          // Report-only until browser consoles show no violations; then promote it to the policy above.
          ...(process.env.NODE_ENV === 'production' ? [
            { key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicy },
            { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          ] : []),
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=()' },
        ],
      },
      ...['/admin/:path*', '/login', '/api/auth/:path*'].map(source => ({
        source,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
      // Self-hosted fonts have content-hashed file names, so they can be cached for a year.
      { source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Static artwork folders in public/. Localized HTML keeps Next's own caching so
      // browsers never hold pages that reference chunks removed by a later deploy.
      ...["/manas/:path*", "/intro/:path*", "/manas-airport-transfers/:path*"].map(source => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      })),
    ];
  },
  async redirects() {
    return [
      // Exact legacy URLs (old /place and /tour slugs, root sections). Renames only;
      // unchanged place slugs are covered by the /place/:slug rule below.
      ...Object.entries(legacyRedirects).map(([source, destination]) => ({ source, destination, permanent: true })),
      // Order matters: the explicit /places/en/... entries above win over /places/:slug*.
      ...[
        ["/places/en/tours/:path*", "/en/tours/:path*"],
        ["/:lang/places/en/tours", "/:lang/tours"],
        ["/:lang/places/en/tours/:path*", "/:lang/tours/:path*"],
        ["/places/:slug*", "/en/places/:slug*"],
        ["/articles/:slug*", "/en/articles/:slug*"],
        ["/tours/:slug*", "/en/tours/:slug*"],
        ["/place/:slug", "/en/places/:slug"],
      ].map(([source, destination]) => ({ source, destination, permanent: true })),
    ];
  },
  images: {
    maximumDiskCacheSize: 256 * 1024 * 1024,
    // WebP costs less CPU to encode on a cold image cache than AVIF.
    formats: ["image/webp"],
    qualities: [60, 75],
    // /uploads files are replaced by new names, not edited in place, so optimized copies can be
    // cached for a year. Rename a public/ image when changing it, or browsers keep the old one.
    minimumCacheTTL: 31536000,
    deviceSizes: [384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    // Keep thumbnail widths and a compact 384px source available to content images.
    imageSizes: [32, 48, 64, 72, 88, 96, 128, 144, 176, 216, 256, 264, 384],
    remotePatterns: [
      { protocol: "https", hostname: "central-asia.live", pathname: "/uploads/**" },
      // YouTube posters for the click-to-play video facade.
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },
    ],
  },
  experimental: {
    // Prerendering every locale must fit the content API's request limit.
    cpus: 2,
    // inlineCss is off: it inlined ~79 KiB of site-wide CSS into every page and Next repeated it
    // in the RSC payload (~158 KiB of each HTML). One cached same-origin stylesheet is cheaper.
    staticGenerationMaxConcurrency: 1,
    // Next 16.5: size chunks by minified code (default in 16.5, explicit so a canary/stable
    // flip can't silently change chunking), and emit per-component chunks inside merged ones
    // so the browser runtime can fetch only the components a navigation needs.
    turbopackMinifyBeforeChunking: true,
    turbopackChunking: { generateComponentChunks: true },
    // Next 16.5: optimize /_next/image with @next/safe-image-optimization instead of sharp.
    // It supports WebP/JPEG/PNG/GIF output; images.formats is WebP only, so nothing is lost.
    imgOptSafeMode: { nextImage: true },
    // Next 16.5: router.experimental_prepare(), used by PrepareNavigation for content cards.
    prepareNavigation: true,
    // Next 16.5 [no-unsafe-inline]: React instructions, the Flight payload and the Turbopack
    // bootstrap are streamed as data and applied by one static runtime script, instead of inline
    // <script> tags, so the CSP can drop 'unsafe-inline' for scripts without per-response nonces
    // (which static pages can't have). Opts the app directory into react@experimental.
    externalBrowserRuntime: true,
    // Next 16.5: Go Route Handlers (src/app/rum/route.go). next build needs Go 1.24+ on PATH
    // (or TURBOPACK_GO); next start runs the compiled executable without Go.
    goRoutes: true,
  },
};


// Export the combined config
// Keep production builds from overwriting chunks used by a running dev server.
module.exports = (phase) => {
  const distDir = phase === PHASE_DEVELOPMENT_SERVER ? '.next' : (process.env.NEXT_DIST_DIR || '.next-build');
  // Per build, so a deploy starts from the entries its own prerender wrote.
  process.env.GUIDEBOOK_USE_CACHE_DIR ||= path.join(__dirname, distDir, 'cache', 'use-cache');
  return { ...nextConfig, distDir };
};
