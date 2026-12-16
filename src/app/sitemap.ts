import type { MetadataRoute } from "next";
import { alternatesFor, locales, localizedPath, pathnames, type RouteKey } from "@/i18n/config";
import { serviceCategorySlugs } from "@/content/slugs";
import { siteSettings } from "@/content/site";

const abs = (p: string) => new URL(p, siteSettings.siteUrl).toString();
const absAll = (rec: Record<string, string>) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, abs(v)]));

/** All public pages in all languages, with hreflang alternates. Draft legal pages are excluded (noindex). */
export default function sitemap(): MetadataRoute.Sitemap {
  const routes = (Object.keys(pathnames) as RouteKey[]).filter((r) => r !== "privacy" && r !== "cookies" && r !== "dataRequest");
  const entries: MetadataRoute.Sitemap = [];
  for (const route of routes) {
    for (const l of locales) {
      entries.push({
        url: abs(localizedPath(l, route)),
        changeFrequency: "weekly",
        priority: route === "home" ? 1 : route === "booking" || route === "services" ? 0.9 : 0.7,
        alternates: { languages: absAll(alternatesFor(route)) },
      });
    }
  }
  for (const slugs of Object.values(serviceCategorySlugs)) {
    for (const l of locales) {
      entries.push({
        url: abs(localizedPath(l, "services", { slug: slugs[l] })),
        changeFrequency: "monthly",
        priority: 0.8,
        alternates: { languages: absAll(alternatesFor("services", (x) => slugs[x])) },
      });
    }
  }
  return entries;
}
