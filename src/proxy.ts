import { NextResponse, type NextRequest } from "next/server";
import {
  defaultLocale,
  internalSegment,
  isLocale,
  pathnames,
  type Locale,
  type RouteKey,
} from "@/i18n/config";
import { serviceCategorySlugs } from "@/content/slugs";

function detectLocale(request: NextRequest): Locale {
  const cookie = request.cookies.get("locale")?.value;
  if (isLocale(cookie)) return cookie;
  const header = request.headers.get("accept-language") ?? "";
  const prefs = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().slice(0, 2), q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  for (const p of prefs) if (isLocale(p.lang)) return p.lang;
  return defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const parts = pathname.split("/").filter(Boolean);
  const first = parts[0];

  // No locale prefix → redirect to the detected locale.
  if (!isLocale(first)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${detectLocale(request)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const locale = first;
  const seg = parts[1];
  if (!seg) return NextResponse.next();

  const routes = Object.keys(pathnames) as RouteKey[];

  // Localized segment → rewrite to the internal route folder.
  const route = routes.find((k) => pathnames[k][locale] === seg);
  if (route) {
    // Unknown service slug → real 404 status (a streamed notFound() would already have sent 200).
    if (route === "services" && parts[2] && (parts.length > 3 || !Object.values(serviceCategorySlugs).some((s) => s[locale] === parts[2]))) {
      const url = request.nextUrl.clone();
      url.pathname = `/${locale}/__not-found`; // matched by [lang]/[...rest] → localized 404
      return NextResponse.rewrite(url);
    }
    const internal = internalSegment[route];
    if (internal === seg) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = ["", locale, internal, ...parts.slice(2)].join("/");
    return NextResponse.rewrite(url);
  }

  // Internal (English) segment used under another locale → canonical localized URL.
  const byInternal = routes.find((k) => internalSegment[k] === seg && internalSegment[k] !== "");
  if (byInternal) {
    const url = request.nextUrl.clone();
    url.pathname = ["", locale, pathnames[byInternal][locale], ...parts.slice(2)].join("/");
    return NextResponse.redirect(url, 308);
  }

  return NextResponse.next();
}

export const config = {
  // Skip Next internals, API, admin, files with an extension, and SEO files.
  matcher: ["/((?!_next|api|admin|.*\\..*|sitemap.xml|robots.txt).*)"],
};
