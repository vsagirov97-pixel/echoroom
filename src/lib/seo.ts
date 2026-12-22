import type { Metadata } from "next";
import { alternatesFor, hreflang, localizedPath, type Locale, type RouteKey } from "@/i18n/config";
import { getSettings } from "@/lib/server/content";

export async function pageMetadata({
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
}): Promise<Metadata> {
  const { siteName } = await getSettings();
  const canonical = localizedPath(locale, route, slugFor ? { slug: slugFor(locale) } : undefined);
  return {
    title: route === "home" ? { absolute: `${title} | ${siteName}` } : title,
    description,
    alternates: { canonical, languages: alternatesFor(route, slugFor) },
    openGraph: {
      title,
      description,
      url: canonical,
      locale: hreflang[locale].replace("-", "_"),
      siteName,
      type: "website",
      images: [{ url: "/og.jpg", width: 1200, height: 630, alt: siteName }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/og.jpg"] },
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}
