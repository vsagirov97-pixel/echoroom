"use client";

import Link from "next/link";
import { usePublicPath } from "@/lib/use-public-path";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronDown, Globe } from "lucide-react";
import { localeNames, locales, switchLocalePath, type Locale } from "@/i18n/config";

function remember(l: Locale) {
  document.cookie = `locale=${l}; path=/; max-age=31536000; samesite=lax`;
}

export function LanguageSwitcher({
  locale,
  label,
  variant = "dropdown",
  className,
}: {
  locale: Locale;
  label: string;
  variant?: "dropdown" | "inline";
  className?: string;
}) {
  const pathname = usePublicPath();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (variant === "inline") {
    return (
      <div role="group" aria-label={label} className={clsx("flex gap-2", className)}>
        {locales.map((l) => (
          <Link
            key={l}
            href={switchLocalePath(pathname, l)}
            hrefLang={l}
            lang={l}
            onClick={() => remember(l)}
            aria-current={l === locale ? "true" : undefined}
            className={clsx(
              "flex-1 rounded-full border py-2.5 text-center text-sm font-medium uppercase",
              l === locale ? "border-accent/60 bg-accent/10 text-fg" : "border-line text-muted",
            )}
          >
            {l}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div ref={ref} className={clsx("relative", className)}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium uppercase text-muted hover:bg-fg/5 hover:text-fg"
      >
        <Globe className="size-4" aria-hidden />
        {/* Visible code stays part of the accessible name (WCAG 2.5.3). */}
        <span className="sr-only">{label}: </span>
        <span lang={locale}>{locale}</span>
        <ChevronDown className={clsx("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        // The list is a light card even when the bar over a photograph is light on dark.
        <ul
          style={{ "--color-fg": "#1c1917", "--color-muted": "#4a433d" } as React.CSSProperties}
          className="card absolute right-0 mt-2 w-44 overflow-hidden p-1 text-fg shadow-2xl"
        >
          {locales.map((l) => (
            <li key={l}>
              <Link
                href={switchLocalePath(pathname, l)}
                hrefLang={l}
                lang={l}
                onClick={() => {
                  remember(l);
                  setOpen(false);
                }}
                aria-current={l === locale ? "true" : undefined}
                className={clsx(
                  "flex items-center justify-between rounded-lg px-3 py-2 text-sm",
                  l === locale ? "bg-fg/5 text-fg" : "text-muted hover:bg-fg/5 hover:text-fg",
                )}
              >
                {localeNames[l]}
                <span className="text-xs uppercase text-subtle">{l}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
