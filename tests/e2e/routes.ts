import { categorySlug, localizedPath, locales, type Locale, type RouteKey } from "@/i18n/config";
import { categories } from "@/content/services";

export const staticRoutes: RouteKey[] = ["home", "services", "pricing", "portfolio", "about", "booking", "contact", "privacy", "cookies", "dataRequest"];

/** Every public page in every language, including one page per service category. */
export function allPages(): { locale: Locale; key: string; path: string }[] {
  return locales.flatMap((locale) => [
    ...staticRoutes.map((r) => ({ locale, key: r, path: localizedPath(locale, r) })),
    ...categories.map((c) => ({ locale, key: `service-${c.id}`, path: localizedPath(locale, "services", { slug: categorySlug(c.id, locale) }) })),
  ]);
}
