import { ArrowRight, Check, Clock, MapPin, Plus } from "lucide-react";
import { ButtonLink, Container, Eyebrow, Section, SectionHeading } from "@/components/ui";
import { ContactLinks } from "@/components/site/ContactLinks";
import { localizedPath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { nb } from "@/lib/typography";
import { getFaq, getSettings, hasAnyContact } from "@/lib/server/content";

export function Steps({ dict, index }: { dict: Dictionary; index?: number }) {
  return (
    <Section>
      <Container>
        <SectionHeading eyebrow={dict.home.stepsEyebrow} index={index} title={dict.home.stepsTitle} />
        <ol className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-5">
          {dict.home.steps.map((s, i) => (
            <li key={s.title} className="border-b border-line py-8 sm:pr-8 sm:last:col-span-2 lg:last:col-span-1 lg:border-b-0 lg:border-r lg:px-6 lg:first:pl-0 lg:last:border-r-0">
              <span className="font-display text-6xl leading-none text-accent tabular-nums">0{i + 1}</span>
              <h3 className="mt-6 font-sans text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-pretty text-muted">{nb(s.text)}</p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}

export async function Faq({ dict, locale, title, index }: { dict: Dictionary; locale: Locale; title?: string; index?: number }) {
  const items = await getFaq(locale);
  if (!items.length) return null;
  return (
    <Section>
      <Container className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Eyebrow index={index}>{dict.home.faqEyebrow}</Eyebrow>
          <h2 className="text-[2.75rem] md:text-6xl">{title ?? dict.home.faqTitle}</h2>
        </div>
        <div className="border-t border-line lg:col-span-8">
          {items.map((item) => (
            <details key={item.id} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-left text-lg font-medium md:text-xl [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus className="size-5 shrink-0 text-accent-ink transition-transform group-open:rotate-45" aria-hidden />
              </summary>
              <p className="max-w-2xl pb-6 text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </Section>
  );
}

export async function FaqJsonLd({ locale }: { locale: Locale }) {
  const items = await getFaq(locale);
  if (!items.length) return null;
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export async function ContactsBlock({ dict, locale, index }: { dict: Dictionary; locale: Locale; index?: number }) {
  const s = await getSettings();
  return (
    <Section className="pt-0">
      <Container>
        <SectionHeading
          eyebrow={dict.home.contactsEyebrow}
          index={index}
          title={dict.home.contactsTitle}
          action={<ButtonLink href={localizedPath(locale, "contact")} variant="secondary">{dict.nav.contact}</ButtonLink>}
        />
        {hasAnyContact(s) ? (
          <div className="grid gap-6 border-t border-line pt-8 md:grid-cols-3">
            {s.address && (
              <p className="flex gap-3">
                <MapPin className="size-5 shrink-0 text-accent-ink" aria-hidden />
                <span>{s.address[locale]}</span>
              </p>
            )}
            {s.openingHours && (
              <p className="flex gap-3">
                <Clock className="size-5 shrink-0 text-accent-ink" aria-hidden />
                <span className="whitespace-pre-line">{s.openingHours[locale]}</span>
              </p>
            )}
            <ContactLinks />
          </div>
        ) : (
          <p className="border-t border-line pt-8 text-muted">{dict.contact.pending}</p>
        )}
      </Container>
    </Section>
  );
}

export function FinalCta({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  return (
    <section className="inverse py-24 md:py-36">
      <Container className="grid gap-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <Eyebrow className="text-accent-soft">{dict.home.finalEyebrow}</Eyebrow>
          <h2 className="text-5xl max-[359px]:text-[2.5rem] md:text-7xl xl:text-8xl">{nb(dict.home.finalTitle)}</h2>
        </div>
        <div className="lg:col-span-5 xl:pl-8">
          <p className="max-w-md text-lg text-pretty text-muted">{nb(dict.home.finalText)}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <ButtonLink href={localizedPath(locale, "booking")} size="lg" data-analytics="cta_booking_final">
              {dict.home.finalCta}
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href={localizedPath(locale, "contact")} size="lg" variant="outline-light">
              {dict.home.finalSecondary}
            </ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}

export function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((t) => (
        <li key={t} className="flex gap-3 text-muted">
          <Check className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}
