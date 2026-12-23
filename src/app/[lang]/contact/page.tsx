import type { Metadata } from "next";
import clsx from "clsx";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { localizedPath } from "@/i18n/config";
import { contactItems } from "@/components/site/ContactLinks";
import { ContactButtons, PlaceRows } from "@/components/site/ContactRows";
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
      <PageHeader
        title={dict.contact.title}
        subtitle={items.length ? (s.phone ? dict.contact.subtitle : dict.contact.subtitleWrite) : undefined}
        action={<ContactButtons settings={s} className="md:max-lg:justify-start lg:max-w-[50%] lg:shrink-0" />}
      />
      {(nothing || s.address || s.openingHours || s.geo) && <Section>
        <Container className={clsx("grid gap-8 lg:gap-12", s.geo && "lg:grid-cols-[1fr_1.3fr]")}>
          <div className="flex flex-col gap-4">
            {nothing && (
              <div className="card flex flex-col items-start gap-5 p-6 md:flex-row md:items-center md:justify-between md:p-8">
                <p className="text-lg text-pretty text-muted">{dict.contact.pending}</p>
                <ButtonLink href={localizedPath(locale, "booking")} className="shrink-0">
                  {dict.nav.book}
                </ButtonLink>
              </div>
            )}
            <PlaceRows settings={s} dict={dict} locale={locale} narrow={!!s.geo} />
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
      </Section>}
    </>
  );
}
