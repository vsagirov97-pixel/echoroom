import { Check, ChevronDown, Clock, MapPin } from "lucide-react";
import { ButtonLink, Container, Section, SectionHeading } from "@/components/ui";
import { ContactLinks } from "@/components/site/ContactLinks";
import { localizedPath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { hasAnyContact, siteSettings } from "@/content/site";

export function Steps({ dict }: { dict: Dictionary }) {
  return (
    <Section>
      <Container>
        <SectionHeading title={dict.home.stepsTitle} />
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {dict.home.steps.map((s, i) => (
            <li key={s.title} className="card relative p-6">
              <span className="font-display text-sm font-semibold text-violet-soft tabular-nums">0{i + 1}</span>
              <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}

export function Faq({ dict, title }: { dict: Dictionary; title?: string }) {
  return (
    <Section>
      <Container className="grid gap-10 lg:grid-cols-[1fr_2fr]">
        <SectionHeading title={title ?? dict.home.faqTitle} />
        <div className="flex flex-col gap-3">
          {dict.faq.map((item) => (
            <details key={item.q} className="card group p-0 open:bg-surface/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-left font-medium md:p-6 [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown className="size-5 shrink-0 text-subtle transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="px-5 pb-5 text-muted md:px-6 md:pb-6">{item.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </Section>
  );
}

export function FaqJsonLd({ dict }: { dict: Dictionary }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: dict.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function ContactsBlock({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const s = siteSettings;
  return (
    <Section>
      <Container>
        <SectionHeading
          title={dict.home.contactsTitle}
          action={<ButtonLink href={localizedPath(locale, "contact")} variant="secondary">{dict.nav.contact}</ButtonLink>}
        />
        {hasAnyContact() ? (
          <div className="card grid gap-6 p-6 md:grid-cols-3 md:p-8">
            {s.address && (
              <p className="flex gap-3">
                <MapPin className="size-5 shrink-0 text-violet-soft" aria-hidden />
                <span>{s.address[locale]}</span>
              </p>
            )}
            {s.openingHours && (
              <p className="flex gap-3">
                <Clock className="size-5 shrink-0 text-violet-soft" aria-hidden />
                <span className="whitespace-pre-line">{s.openingHours[locale]}</span>
              </p>
            )}
            <ContactLinks />
          </div>
        ) : (
          <p className="card p-6 text-muted md:p-8">{dict.contact.pending}</p>
        )}
      </Container>
    </Section>
  );
}

export function FinalCta({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  return (
    <Section className="pt-0">
      <Container>
        <div className="relative overflow-hidden rounded-[28px] border border-violet/30 px-6 py-16 text-center md:px-16 md:py-24">
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgb(139_92_246/0.35),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgb(59_130_246/0.25),transparent_60%)]" />
          <h2 className="mx-auto max-w-3xl text-3xl font-semibold md:text-5xl">{dict.home.finalTitle}</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted">{dict.home.finalText}</p>
          <ButtonLink href={localizedPath(locale, "booking")} size="lg" className="mt-8" data-analytics="cta_booking_final">
            {dict.home.finalCta}
          </ButtonLink>
        </div>
      </Container>
    </Section>
  );
}

export function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((t) => (
        <li key={t} className="flex gap-3 text-muted">
          <Check className="mt-0.5 size-5 shrink-0 text-violet-soft" aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}
