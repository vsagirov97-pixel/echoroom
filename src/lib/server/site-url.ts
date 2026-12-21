import "server-only";

/** Public address of the site for links in emails and OAuth redirects (no trailing slash). */
export function siteUrl() {
  const url =
    process.env.SITE_URL ??
    process.env.RENDER_EXTERNAL_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return url.replace(/\/$/, "");
}
