import { Check, Clock, MapPin, Plus } from "lucide-react";
import { ButtonLink, Container, Section, SectionHeading, sectionTitle } from "@/components/ui";
import { ContactLinks, contactItems } from "@/components/site/ContactLinks";
import { localizedPath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { nb } from "@/lib/typography";
import { getFaq, getSettings, hasAnyContact } from "@/lib/server/content";

export function Steps({ dict }: { dict: Dictionary }) {
  return (
    <Section>
      <Container>
        <SectionHeading title={dict.home.stepsTitle} />
        <ol className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-5">
          {dict.home.steps.map((s, i) => (
            <li key={s.title} className="border-t border-line-strong pt-6 pb-10 lg:pb-0 sm:last:col-span-2 lg:last:col-span-1">
              <span className="font-display text-6xl leading-none text-accent tabular-nums">0{i + 1}</span>
              <h3 className="mt-6 font-sans text-xl leading-snug font-semibold">{s.title}</h3>
              <p className="mt-2 text-base text-pretty text-muted">{nb(s.text)}</p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}

export async function Faq({ dict, locale, title }: { dict: Dictionary; locale: Locale; title?: string }) {
  const items = await getFaq(locale);
  if (!items.length) return null;
  return (
    <Section>
      <Container className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 className={sectionTitle}>{title ?? dict.home.faqTitle}</h2>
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

/** Hidden until the owner fills in at least one contact in the admin panel. */
export async function ContactsBlock({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const s = await getSettings();
  if (!hasAnyContact(s)) return null;
  return (
    <Section className="pt-0">
      <Container>
        <SectionHeading
          title={dict.home.contactsTitle}
          action={<ButtonLink href={localizedPath(locale, "contact")} variant="secondary">{dict.nav.contact}</ButtonLink>}
        />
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
      </Container>
    </Section>
  );
}

export async function FinalCta({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  // A question needs a phone, email or messenger to go to; until one is set it goes through the request form.
  const askRoute = contactItems(await getSettings()).length ? "contact" : "booking";
  return (
    <section className="inverse py-14 md:py-16 lg:py-20">
      <Container>
        {/* The title takes one line on laptops; below it the text and the buttons share one level */}
        <h2 className={sectionTitle}>{nb(dict.home.finalTitle)}</h2>
        <div className="mt-5 flex flex-col items-start gap-7 lg:mt-7 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
          <p className="max-w-2xl text-lg text-pretty text-muted lg:text-xl">{nb(dict.home.finalText)}</p>
          <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row">
            <ButtonLink href={localizedPath(locale, "booking")} size="lg" data-analytics="cta_booking_final">
              {dict.home.finalCta}
            </ButtonLink>
            <ButtonLink href={localizedPath(locale, askRoute)} size="lg" variant="outline-light">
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
