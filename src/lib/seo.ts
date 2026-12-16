import type { Metadata } from "next";
import { alternatesFor, hreflang, localizedPath, type Locale, type RouteKey } from "@/i18n/config";
import { siteSettings } from "@/content/site";

export function pageMetadata({
  locale,
  route,
  title,
  description,
  slugFor,
  noindex,
}: {
  locale: Locale;
  route: RouteKey;
  title: string;
  description?: string;
  slugFor?: (l: Locale) => string | undefined;
  noindex?: boolean;
}): Metadata {
  const canonical = localizedPath(locale, route, slugFor ? { slug: slugFor(locale) } : undefined);
  return {
    title: route === "home" ? { absolute: `${title} | ${siteSettings.siteName}` } : title,
    description,
    alternates: { canonical, languages: alternatesFor(route, slugFor) },
    openGraph: {
      title,
      description,
      url: canonical,
      locale: hreflang[locale].replace("-", "_"),
      siteName: siteSettings.siteName,
      type: "website",
    },
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}
