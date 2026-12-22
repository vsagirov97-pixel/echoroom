import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const ga = Boolean(process.env.NEXT_PUBLIC_GA_ID); // Google Analytics hosts only when it is really used
const gaHosts = "https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com";
// Vercel Blob: the admin panel uploads files straight to the store (see /api/admin/media/direct).
const blobHosts = process.env.BLOB_READ_WRITE_TOKEN ? " https://vercel.com/api/blob https://vercel.com/api/blob/" : "";

/**
 * Content Security Policy. Only our own origin plus optional third parties: Cloudflare Turnstile
 * (anti-bot), the OpenStreetMap embed on the contact page and, when configured, GA4 and Vercel Blob.
 * 'unsafe-inline' for scripts is required by Next.js' inline bootstrap on statically
 * prerendered pages (nonces would force every page to render per request).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://challenges.cloudflare.com${ga ? " https://www.googletagmanager.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${ga ? ` ${gaHosts}` : ""}`,
  "media-src 'self' blob:",
  "font-src 'self'",
  `connect-src 'self' https://challenges.cloudflare.com${ga ? ` ${gaHosts}` : ""}${blobHosts}`,
  "frame-src https://challenges.cloudflare.com https://www.openstreetmap.org",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  // Only once the site is really served over HTTPS (same switch as HSTS); on plain http it breaks loading.
  ...(process.env.ENABLE_HSTS ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // HSTS only makes sense behind HTTPS; enable via env on the production server.
  ...(process.env.ENABLE_HSTS ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Self-contained server bundle for the Docker image (set in the Dockerfile; `next start` keeps working locally).
  output: process.env.STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
