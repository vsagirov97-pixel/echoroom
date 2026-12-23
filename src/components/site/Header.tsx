"use client";

import Link from "next/link";
import { usePublicPath } from "@/lib/use-public-path";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Menu, X } from "lucide-react";
import { localizedPath, type Locale, type RouteKey } from "@/i18n/config";
import { buttonClass } from "@/components/ui";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

type NavLabels = {
  home: string;
  services: string;
  pricing: string;
  portfolio: string;
  about: string;
  contact: string;
  book: string;
  menu: string;
  close: string;
  language: string;
};

const NAV: RouteKey[] = ["services", "pricing", "portfolio", "about", "contact"];

export function Header({ locale, labels, siteName }: { locale: Locale; labels: NavLabels; siteName: string }) {
  const pathname = usePublicPath();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu on navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (route: RouteKey) => {
    const href = localizedPath(locale, route);
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Pages that open with a photograph: the bar is light until the page is scrolled.
  const services = `${localizedPath(locale, "services")}/`;
  const overPhoto = !scrolled && !open && (pathname === localizedPath(locale, "home") || pathname.startsWith(services) || isActive("about") || isActive("contact"));

  return (
    <header
      style={overPhoto ? ({ "--color-fg": "var(--color-canvas)", "--color-muted": "rgb(244 238 228 / 0.82)" } as React.CSSProperties) : undefined}
      className={clsx(
        overPhoto && "text-canvas",
        "fixed inset-x-0 top-0 z-40 transition-[background,border-color,backdrop-filter] duration-300",
        scrolled || open ? "border-b border-line bg-canvas/90 backdrop-blur-md" : "border-b border-transparent",
      )}
    >
      <div className="container-page flex h-16 items-center justify-between gap-6 md:h-20">
        <Link href={localizedPath(locale, "home")} className="shrink-0" aria-label={siteName}>
          <Logo name={siteName} />
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((route) => (
              <li key={route}>
                <Link
                  href={localizedPath(locale, route)}
                  aria-current={isActive(route) ? "page" : undefined}
                  className={clsx(
                    "px-3 py-2 text-[0.9375rem] font-medium transition-colors",
                    isActive(route) ? "text-fg underline decoration-accent decoration-2 underline-offset-8" : "text-muted hover:text-fg",
                  )}
                >
                  {labels[route as keyof NavLabels]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher locale={locale} label={labels.language} className="hidden sm:block" />
          {/* Phones have the bottom bar instead. The wrapper hides it: the button's own inline-flex would win over `hidden`. */}
          <div className="hidden sm:block">
            <Link href={localizedPath(locale, "booking")} className={buttonClass("primary", "sm")}>
              {labels.book}
            </Link>
          </div>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full text-fg hover:bg-fg/5 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? labels.close : labels.menu}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu: full-screen sheet, not a shrunken desktop nav. Its height is explicit: the header's
          backdrop blur makes the header the reference box, so `bottom-0` would squeeze the sheet to a strip. */}
      <div
        id="mobile-menu"
        hidden={!open}
        className="fixed inset-x-0 top-16 h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain bg-canvas px-5 pt-6 pb-10 md:top-20 md:h-[calc(100dvh-5rem)] md:px-10 lg:hidden"
      >
        <nav aria-label="Mobile">
          <ul className="flex flex-col">
            {(["home", ...NAV] as RouteKey[]).map((route, i) => (
              <li key={route} className="border-b border-line" style={{ animation: `fade-up .4s ${i * 40}ms both` }}>
                <Link
                  href={localizedPath(locale, route)}
                  aria-current={isActive(route) ? "page" : undefined}
                  className={clsx("flex py-4 font-display text-4xl", isActive(route) ? "text-fg" : "text-muted")}
                >
                  {labels[route as keyof NavLabels]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-8 flex flex-col gap-4">
          <Link href={localizedPath(locale, "booking")} className={buttonClass("primary", "lg", "w-full")}>
            {labels.book}
          </Link>
          <LanguageSwitcher locale={locale} label={labels.language} variant="inline" />
        </div>
      </div>
    </header>
  );
}

/** Static header (logo only) shown for an instant while the interactive header loads. Same height, no layout shift. */
export function HeaderFallback({ siteName }: { siteName: string }) {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-transparent">
      <div className="container-page flex h-16 items-center md:h-20">
        <Logo name={siteName} />
      </div>
    </header>
  );
}
