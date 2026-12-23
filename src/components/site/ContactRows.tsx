import clsx from "clsx";
import { buttonClass } from "@/components/ui";
import type { SiteSettings } from "@/content/site";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { contactItems } from "./ContactLinks";

/** Every way to reach the studio as a button. Messengers are named by the service, never by the account name. */
export function ContactButtons({ settings, className }: { settings: SiteSettings; className?: string }) {
  const items = contactItems(settings);
  if (!items.length) return null;
  return (
    <ul className={clsx("flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap md:justify-end", className)}>
      {items.map((i, n) => (
        <li key={i.key}>
          <a
            href={i.href}
            data-analytics={i.event}
            {...(i.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className={buttonClass(n === 0 ? "primary" : "secondary", "lg", "w-full")}
          >
            {i.icon}
            {i.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Address and opening hours, one per line, in large type. */
export function PlaceRows({ settings: s, dict, locale, narrow }: { settings: SiteSettings; dict: Dictionary; locale: Locale; narrow?: boolean }) {
  const rows = [
    s.address && { name: dict.contact.address, value: s.address[locale] },
    s.openingHours && { name: dict.contact.hours, value: s.openingHours[locale] },
  ].filter((r) => !!r);
  if (!rows.length) return null;
  return (
    <dl className="border-t border-line-strong">
      {rows.map((r) => (
        <div key={r.name} className={clsx("grid gap-x-8 gap-y-1 border-b border-line py-5 md:py-6", !narrow && "md:grid-cols-[14rem_minmax(0,1fr)] md:items-baseline")}>
          <dt className="text-base text-muted">{r.name}</dt>
          <dd className="min-w-0 font-display text-2xl leading-snug [overflow-wrap:anywhere] whitespace-pre-line md:text-3xl">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
