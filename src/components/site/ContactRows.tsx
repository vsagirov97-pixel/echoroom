import clsx from "clsx";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import type { SiteSettings } from "@/content/site";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { contactItems } from "./ContactLinks";

/** Every contact the owner has filled in, one per line: what it is, then the contact itself in large type. */
export function ContactRows({ settings: s, dict, locale, narrow }: { settings: SiteSettings; dict: Dictionary; locale: Locale; narrow?: boolean }) {
  const names: Record<string, string> = { phone: dict.contact.phone, email: dict.contact.email };
  const row = clsx("grid gap-x-8 gap-y-1 py-5 md:py-6", !narrow && "md:grid-cols-[14rem_minmax(0,1fr)] md:items-baseline");
  const value = (v: ReactNode) => <span className="min-w-0 font-display text-2xl leading-snug [overflow-wrap:anywhere] whitespace-pre-line md:text-3xl">{v}</span>;
  return (
    <ul className="border-t border-line-strong">
      {s.address && (
        <li className={clsx("border-b border-line", row)}>
          <span className="text-base text-muted">{dict.contact.address}</span>
          {value(s.address[locale])}
        </li>
      )}
      {s.openingHours && (
        <li className={clsx("border-b border-line", row)}>
          <span className="text-base text-muted">{dict.contact.hours}</span>
          {value(s.openingHours[locale])}
        </li>
      )}
      {contactItems(s).map((i) => (
        <li key={i.key} className="border-b border-line">
          <a
            href={i.href}
            data-analytics={i.event}
            {...(i.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className={clsx("group transition-colors hover:text-accent-ink", row)}
          >
            <span className="text-base text-muted">{names[i.key] ?? i.label}</span>
            <span className="flex items-center justify-between gap-4">
              {value(i.value)}
              <ArrowUpRight className="size-5 shrink-0 text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent lg:size-6" aria-hidden />
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
