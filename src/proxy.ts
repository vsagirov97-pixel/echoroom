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

const REWRITE_MARK = "x-echoroom-rewritten";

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

  // Admin: not localized. Without a session cookie go straight to the login page
  // (password recovery is open too)
  // (the real session check happens on the server in every admin page and action).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const res =
      pathname !== "/admin/login" && pathname !== "/admin/reset" && !request.cookies.has("er_admin")
        ? NextResponse.redirect(new URL("/admin/login", request.url))
        : NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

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
    // Mark our own rewrite: some runtimes (the standalone server) pass the rewritten
    // request through the proxy again, and it must not be redirected back (308 loop).
    const headers = new Headers(request.headers);
    headers.set(REWRITE_MARK, "1");
    return NextResponse.rewrite(url, { request: { headers } });
  }

  // Internal (English) segment used under another locale → canonical localized URL.
  const byInternal = routes.find((k) => internalSegment[k] === seg && internalSegment[k] !== "");
  if (byInternal && !request.headers.has(REWRITE_MARK)) {
    const url = request.nextUrl.clone();
    url.pathname = ["", locale, pathnames[byInternal][locale], ...parts.slice(2)].join("/");
    return NextResponse.redirect(url, 308);
  }

  return NextResponse.next();
}

export const config = {
  // Skip Next internals, API, files with an extension, and SEO files. /admin is handled above.
  matcher: ["/((?!_next|api|.*\\..*|sitemap.xml|robots.txt).*)"],
};
