import { Check, Plus } from "lucide-react";
import { ButtonLink, Container, CtaHeading, Section, SectionHeading } from "@/components/ui";
import { contactItems } from "@/components/site/ContactLinks";
import { ContactButtons, PlaceRows } from "@/components/site/ContactRows";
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
            <li key={s.title} className="grid grid-cols-[4.5rem_minmax(0,1fr)] content-start border-t border-line-strong py-6 sm:block sm:pt-6 sm:pb-10 sm:last:col-span-2 sm:last:pb-0 lg:pb-0 lg:last:col-span-1">
              <span className="row-span-2 font-display text-5xl leading-none text-accent tabular-nums sm:text-6xl">0{i + 1}</span>
              <h3 className="sm:mt-6 font-sans text-xl leading-snug font-semibold">{s.title}</h3>
              <p className="mt-2 text-base text-pretty text-muted">{nb(s.text)}</p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}

/** Sound bars from the logo: the open question is the one that "plays". */
function PlayingMark() {
  return (
    <svg viewBox="0 0 20 20" className="hidden size-5 lg:group-open:block" aria-hidden>
      {[[1, 5], [5.5, 11], [10, 18], [14.5, 8]].map(([x, h]) => (
        <rect key={x} x={x} y={(20 - h) / 2} width="2.5" height={h} rx="1.25" fill="currentColor" />
      ))}
    </svg>
  );
}

/**
 * Phones and tablets: an accordion. Laptops: questions on the left, the open answer large on the right.
 * The same <details> serve both, so every answer stays in the page without scripts.
 */
export async function Faq({ dict, locale, title }: { dict: Dictionary; locale: Locale; title?: string }) {
  const items = await getFaq(locale);
  if (!items.length) return null;
  return (
    <Section>
      <Container>
        <SectionHeading title={title ?? dict.home.faqTitle} />
        <div className="relative border-t border-line-strong lg:min-h-80 lg:border-t-0 lg:pr-[54%]">
          <div className="absolute inset-y-0 right-0 hidden w-1/2 rounded-sm bg-surface lg:block" aria-hidden />
          {items.map((item, i) => (
            <details key={item.id} name={`faq-${locale}`} open={i === 0} className="faq-item group border-b border-line lg:first-of-type:border-t">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-lg font-medium transition-colors hover:text-accent-ink lg:group-open:pointer-events-none lg:group-open:text-accent-ink [&::-webkit-details-marker]:hidden">
                {nb(item.q)}
                <span className="shrink-0 text-accent-ink">
                  <Plus className="size-5 transition-transform group-open:rotate-45 lg:group-open:hidden" aria-hidden />
                  <PlayingMark />
                </span>
              </summary>
              <div className="faq-answer pb-6 lg:absolute lg:inset-y-0 lg:right-0 lg:flex lg:w-1/2 lg:overflow-y-auto lg:p-10 xl:p-14">
                <p className="max-w-2xl text-pretty text-muted lg:my-auto lg:font-display lg:text-[1.75rem] lg:leading-[1.35] lg:text-fg xl:text-[2rem]">{nb(item.a)}</p>
              </div>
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
    <Section>
      <Container>
        <SectionHeading
          title={s.address ? dict.home.contactsTitle : dict.nav.contact}
          className="mb-7 md:mb-8"
        />
        <ContactButtons settings={s} className={s.address || s.openingHours ? "mb-10 md:mb-12" : undefined} />
        <PlaceRows settings={s} dict={dict} locale={locale} />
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
        <CtaHeading
          title={dict.home.finalTitle}
          text={dict.home.finalText}
          actions={
            <>
              <ButtonLink href={localizedPath(locale, "booking")} size="lg" data-analytics="cta_booking_final">
                {dict.home.finalCta}
              </ButtonLink>
              <ButtonLink href={localizedPath(locale, askRoute)} size="lg" variant="outline-light">
                {dict.home.finalSecondary}
              </ButtonLink>
            </>
          }
        />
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
