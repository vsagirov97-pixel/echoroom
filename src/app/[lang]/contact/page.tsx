import type { Metadata } from "next";
import clsx from "clsx";
import { Clock, MapPin } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { localizedPath } from "@/i18n/config";
import { contactItems } from "@/components/site/ContactLinks";
import { getSettings } from "@/lib/server/content";
import { ButtonLink, Container, PageHeader, Section } from "@/components/ui";
import { MapEmbed } from "@/components/site/MapEmbed";
import { LocalBusinessJsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "contact", title: dict.meta.contactTitle, description: dict.meta.contactDescription });
}

export default async function ContactPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const s = await getSettings();
  const items = contactItems(s);
  const nothing = !items.length && !s.address && !s.openingHours;

  return (
    <>
      <LocalBusinessJsonLd locale={locale} />
      <PageHeader title={dict.contact.title} subtitle={items.length ? dict.contact.subtitle : undefined} />
      <Section>
        <Container className={clsx("grid gap-6", s.geo && "lg:grid-cols-[1fr_1.3fr]")}>
          <div className={clsx("flex flex-col gap-4", !s.geo && !nothing && "max-w-3xl")}>
            {nothing && (
              <div className="card flex flex-col items-start gap-5 p-6 md:flex-row md:items-center md:justify-between md:p-8">
                <p className="text-lg text-pretty text-muted">{dict.contact.pending}</p>
                <ButtonLink href={localizedPath(locale, "booking")} className="shrink-0">
                  {dict.nav.book}
                </ButtonLink>
              </div>
            )}
            {s.address && (
              <InfoRow icon={<MapPin className="size-5" />} title={dict.contact.address}>
                {s.address[locale]}
              </InfoRow>
            )}
            {s.openingHours && (
              <InfoRow icon={<Clock className="size-5" />} title={dict.contact.hours}>
                <span className="whitespace-pre-line">{s.openingHours[locale]}</span>
              </InfoRow>
            )}
            {items.map((i) => (
              <a
                key={i.key}
                href={i.href}
                data-analytics={i.event}
                {...(i.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="card flex items-center gap-4 p-5 transition-colors hover:border-line-strong"
              >
                <span className="inline-flex size-11 items-center justify-center rounded-xl bg-surface text-accent-ink">{i.icon}</span>
                <span className="font-medium">{i.label}</span>
              </a>
            ))}
          </div>
          {/* No map until the owner sets the address: an empty frame would only repeat the text on the left. */}
          {s.geo && <div className="min-h-80">
            <MapEmbed
              geo={s.geo}
              title={dict.contact.map}
              consentText={dict.contact.mapConsent}
              showLabel={dict.contact.mapShow}
              emptyText={dict.contact.pending}
            />
          </div>}
        </Container>
      </Section>
    </>
  );
}

function InfoRow({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="card flex gap-4 p-5">
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-accent-ink">{icon}</span>
      <div>
        <p className="text-sm text-muted">{title}</p>
        <p className="mt-1">{children}</p>
      </div>
    </div>
  );
}
