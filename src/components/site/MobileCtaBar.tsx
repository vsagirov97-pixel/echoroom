"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck } from "lucide-react";
import { localizedPath, type Locale } from "@/i18n/config";
import { toPublicPath } from "@/i18n/config";
import { buttonClass } from "@/components/ui";

/** Sticky bottom CTA on phones. Hidden on the booking page itself. */
export function MobileCtaBar({ locale, label, secondary }: { locale: Locale; label: string; secondary?: { href: string; label: string; icon: React.ReactNode } }) {
  const pathname = toPublicPath(usePathname());
  const bookingHref = localizedPath(locale, "booking");
  if (pathname.startsWith(bookingHref)) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:hidden">
      <div className="flex gap-2">
        <Link href={bookingHref} className={buttonClass("primary", "md", "flex-1")}>
          <CalendarCheck className="size-4" aria-hidden />
          {label}
        </Link>
        {secondary && (
          <a href={secondary.href} aria-label={secondary.label} className={buttonClass("secondary", "md", "w-12 px-0")} target="_blank" rel="noopener noreferrer">
            {secondary.icon}
          </a>
        )}
      </div>
    </div>
  );
}
