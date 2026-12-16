/**
 * Central i18n + routing configuration.
 * Internal routes (folders under src/app/[lang]) use English keys;
 * public URLs use localized segments, mapped by src/proxy.ts.
 * This file is safe to import from server, client and proxy code.
 */
import { serviceCategorySlugs } from "@/content/slugs";

export const locales = ["ru", "lv", "en"] as const;
export type Locale = (typeof locales)[number];

/** Default locale. Will later be read from SiteSettings (admin), env override for now. */
export const defaultLocale: Locale =
  (process.env.NEXT_PUBLIC_DEFAULT_LOCALE as Locale | undefined) ?? "ru";

export const localeNames: Record<Locale, string> = {
  ru: "Русский",
  lv: "Latviešu",
  en: "English",
};

export const hreflang: Record<Locale, string> = { ru: "ru-LV", lv: "lv-LV", en: "en" };

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

/** Top-level route keys → localized first URL segment. Empty string = home. */
export const pathnames = {
  home: { ru: "", lv: "", en: "" },
  services: { ru: "uslugi", lv: "pakalpojumi", en: "services" },
  pricing: { ru: "ceny", lv: "cenas", en: "pricing" },
  portfolio: { ru: "portfolio", lv: "portfolio", en: "portfolio" },
  about: { ru: "o-studii", lv: "par-studiju", en: "about" },
  booking: { ru: "bronirovanie", lv: "rezervacija", en: "booking" },
  contact: { ru: "kontakty", lv: "kontakti", en: "contact" },
  privacy: { ru: "konfidencialnost", lv: "privatums", en: "privacy" },
  cookies: { ru: "cookies", lv: "sikdatnes", en: "cookies" },
  dataRequest: { ru: "zapros-dannyh", lv: "datu-pieprasijums", en: "data-request" },
} as const satisfies Record<string, Record<Locale, string>>;

export type RouteKey = keyof typeof pathnames;

/** Internal folder name for each route key (under app/[lang]). */
export const internalSegment: Record<RouteKey, string> = {
  home: "",
  services: "services",
  pricing: "pricing",
  portfolio: "portfolio",
  about: "about",
  booking: "booking",
  contact: "contact",
  privacy: "privacy",
  cookies: "cookies",
  dataRequest: "data-request",
};

/** Build a public, localized path. */
export function localizedPath(
  locale: Locale,
  route: RouteKey,
  opts?: { slug?: string; query?: Record<string, string>; hash?: string },
): string {
  const seg = pathnames[route][locale];
  let path = `/${locale}${seg ? `/${seg}` : ""}`;
  if (opts?.slug) path += `/${opts.slug}`;
  if (opts?.query) {
    const q = new URLSearchParams(opts.query).toString();
    if (q) path += `?${q}`;
  }
  if (opts?.hash) path += `#${opts.hash}`;
  return path;
}

/** Category slug for a category id in a locale. */
export function categorySlug(categoryId: string, locale: Locale): string | undefined {
  return serviceCategorySlugs[categoryId]?.[locale];
}

export function categoryIdBySlug(slug: string, locale: Locale): string | undefined {
  return Object.keys(serviceCategorySlugs).find((id) => serviceCategorySlugs[id][locale] === slug);
}

type ResolvedPath = { locale: Locale; route: RouteKey; slug?: string; rest: string[] };

/**
 * Parse a pathname into its route key. Accepts both the public localized form (/ru/uslugi)
 * and the internal form (/ru/services): during prerendering usePathname() returns the
 * internal path, in the browser the public one — both must resolve identically.
 */
export function resolvePublicPath(pathname: string): ResolvedPath | null {
  const parts = pathname.split("/").filter(Boolean);
  const locale = parts[0];
  if (!isLocale(locale)) return null;
  const first = parts[1] ?? "";
  const keys = Object.keys(pathnames) as RouteKey[];
  const route = keys.find((k) => pathnames[k][locale] === first) ?? keys.find((k) => internalSegment[k] === first);
  if (!route) return null;
  return { locale, route, slug: parts[2], rest: parts.slice(3) };
}

/** Same page, other language (used by the language switcher and hreflang). */
export function switchLocalePath(pathname: string, target: Locale): string {
  const resolved = resolvePublicPath(pathname);
  if (!resolved) return localizedPath(target, "home");
  const { locale, route, slug } = resolved;
  if (route === "services" && slug) {
    const id = categoryIdBySlug(slug, locale);
    const targetSlug = id ? categorySlug(id, target) : undefined;
    return localizedPath(target, "services", targetSlug ? { slug: targetSlug } : undefined);
  }
  return localizedPath(target, route, slug ? { slug } : undefined);
}

/** Canonical public form of any (public or internal) pathname. */
export function toPublicPath(pathname: string): string {
  const r = resolvePublicPath(pathname);
  if (!r) return pathname;
  return localizedPath(r.locale, r.route, r.slug ? { slug: [r.slug, ...r.rest].join("/") } : undefined);
}

export function alternatesFor(route: RouteKey, slugFor?: (l: Locale) => string | undefined) {
  const languages: Record<string, string> = {};
  for (const l of locales) {
    languages[hreflang[l]] = localizedPath(l, route, slugFor ? { slug: slugFor(l) } : undefined);
  }
  languages["x-default"] = localizedPath(defaultLocale, route, slugFor ? { slug: slugFor(defaultLocale) } : undefined);
  return languages;
}
