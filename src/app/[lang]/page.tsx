import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categorySlug, localizedPath, type Locale } from "@/i18n/config";
import { categories, productionSummary } from "@/content/services";
import { getEquipment, getPortfolio, getServices, getStudioPhotos, getTestimonials } from "@/lib/server/content";
import { EquipmentCards } from "@/components/sections/EquipmentCards";
import type { Price, ServiceItem } from "@/content/types";
import { VocalShape } from "@/components/sections/VocalShape";
import { Badge, ButtonLink, Container, Section, CtaHeading, SectionHeading } from "@/components/ui";
import { PriceTag } from "@/components/ui/PriceTag";
import { Hero } from "@/components/sections/Hero";
import { ContactsBlock, Faq, FaqJsonLd, FinalCta, Steps } from "@/components/sections/Blocks";
import { PortfolioGrid } from "@/components/sections/PortfolioGrid";
import { LocalBusinessJsonLd } from "@/components/seo/JsonLd";
import { nb } from "@/lib/typography";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "home", title: dict.meta.homeTitle, description: dict.meta.homeDescription });
}

/** Lowest priced service in a category, so the index can say "from …" without inventing a number. */
function minPrice(services: ServiceItem[], categoryId: string): Price | undefined {
  return services
    .filter((s) => s.categoryId === categoryId && s.price.type !== "individual" && s.price.amount != null)
    .sort((a, b) => a.price.amount! - b.price.amount!)[0]?.price;
}

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const [services, portfolioTracks, testimonials, photos, equipment] = await Promise.all([getServices(), getPortfolio(), getTestimonials(), getStudioPhotos(), getEquipment()]);
  const heroPhoto = photos[0];
  const aboutPhoto = photos[1] ?? photos[0];
  const pricePreview = ["vocal-backing-track", "vocal-processing", "vocal-mix", "mastering"]
    .map((id) => services.find((s) => s.id === id && s.price.type !== "individual"))
    .filter((s) => !!s);

  return (
    <>
      <LocalBusinessJsonLd locale={locale} />
      <FaqJsonLd locale={locale} />
      <Hero dict={dict} locale={locale} imageUrl={heroPhoto?.url ?? "/images/hero-microphone.jpg"} imageAlt={heroPhoto ? heroPhoto.alt[locale] || heroPhoto.alt.ru : dict.hero.imageAlt} />
      <VocalShape labels={{ ...dict.home.shape, before: dict.player.before, after: dict.player.after }} />

      {/* Services index */}
      <Section>
        <Container>
          <SectionHeading
            title={dict.home.servicesTitle}
            subtitle={dict.home.servicesText}
            action={<ButtonLink href={localizedPath(locale, "services")} variant="secondary">{dict.common.allServices}</ButtonLink>}
          />
          <ul className="border-t border-line-strong lg:grid lg:grid-cols-[fit-content(24rem)_minmax(0,1fr)_auto] lg:gap-x-12 xl:auto-rows-fr xl:grid-cols-[max-content_minmax(0,1fr)_auto]">
            {categories.map((c) => (
              <ServiceRow key={c.id} locale={locale} href={localizedPath(locale, "services", { slug: categorySlug(c.id, locale) })}
                title={c.title[locale]} tagline={c.tagline[locale]}
                price={minPrice(services, c.id)} dict={dict} />
            ))}
          </ul>
        </Container>
      </Section>

      {/* Full production feature */}
      <Section>
        <Container>
          <div className="rounded-sm bg-surface p-6 md:p-12 lg:p-16">
            <CtaHeading
              inCard
              className="mb-8 md:mb-10"
              title={dict.home.fromScratchTitle}
              text={dict.home.fromScratchText}
              actions={
                <>
                  <ButtonLink href={localizedPath(locale, "booking", { query: { service: "full-production" } })} size="lg">
                    {dict.common.discussProject}
                  </ButtonLink>
                  <ButtonLink href={localizedPath(locale, "services", { slug: categorySlug("fullProduction", locale) })} size="lg" variant="secondary">
                    {dict.common.learnMore}
                  </ButtonLink>
                </>
              }
            />
            {/* Nine stages: three full rows of three, or one column on narrow screens */}
            <ol className="grid gap-x-8 md:grid-cols-3">
              {productionSummary.map((st, i) => (
                <li key={i} className="border-t border-line-strong py-3.5 text-lg font-medium">
                  {st.title[locale]}
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </Section>

      {/* Works — hidden until the first track is published */}
      {portfolioTracks.length > 0 && (
        <Section id="works">
          <Container>
            <SectionHeading
              title={dict.home.worksTitle}
              subtitle={dict.home.worksSubtitle}
              action={<ButtonLink href={localizedPath(locale, "portfolio")} variant="secondary">{dict.nav.portfolio}</ButtonLink>}
            />
            <PortfolioGrid
              tracks={portfolioTracks.slice(0, 3)}
              withFilter={false}
              categoryLabels={dict.portfolio.categories}
              playerLabels={dict.player}
              emptyText={dict.portfolio.empty}
              moreText={dict.portfolio.more}
            />
          </Container>
        </Section>
      )}

      {/* Prices */}
      <Section>
        <Container>
          <SectionHeading
            title={dict.home.pricesTitle}
            subtitle={dict.home.pricesSubtitle}
            action={<ButtonLink href={localizedPath(locale, "pricing")} variant="secondary">{dict.home.pricesAll}</ButtonLink>}
          />
          <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
            {pricePreview.map((s) => (
              <div key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 border-t border-line-strong py-5 sm:row-span-3 sm:grid-cols-1 sm:grid-rows-subgrid sm:content-start sm:gap-0 sm:pt-6 sm:pb-10 lg:pb-0">
                <h3 className="font-sans text-xl leading-snug font-semibold text-balance lg:text-[1.375rem]">{s.title[locale]}</h3>
                <div className="row-span-2 -mt-1.5 sm:row-span-1 sm:mt-8">
                  <PriceTag price={s.price} dict={dict} locale={locale} size="lg" />
                </div>
                {s.price.draft && (
                  <div className="mt-3 sm:mt-6">
                    <Badge>{dict.common.preliminary}</Badge>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Steps dict={dict} />

      {/* About */}
      <Section>
        <Container>
          <SectionHeading
            title={dict.home.aboutTitle}
            action={<ButtonLink href={localizedPath(locale, "about")} variant="secondary">{dict.common.learnMore}</ButtonLink>}
          />
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] overflow-hidden rounded-sm photo-placeholder lg:aspect-auto lg:h-full">
                <Image src={aboutPhoto?.url ?? "/images/studio-control-room.jpg"} alt={aboutPhoto ? aboutPhoto.alt[locale] || aboutPhoto.alt.ru || "" : dict.home.aboutImageAlt} fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
              </div>
            </div>
            <div className="lg:col-span-7">
              <p className="text-lg text-pretty text-muted lg:text-xl">{nb(dict.home.aboutText)}</p>
              <dl className="mt-8 grid gap-x-8 sm:grid-cols-2">
                {dict.home.advantages.map((a) => (
                  <div key={a.title} className="border-t border-line pt-5 pb-7 last:pb-0 sm:nth-last-2:pb-0">
                    <dt className="text-xl font-semibold">{a.title}</dt>
                    <dd className="mt-2 text-base text-pretty text-muted">{nb(a.text)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Container>
      </Section>

      {/* Equipment — only what the owner listed in the admin panel; hidden while empty */}
      {equipment.length > 0 && (
        <Section>
          <Container>
            <SectionHeading
              title={dict.home.equipmentTitle}
              action={<ButtonLink href={localizedPath(locale, "about")} variant="secondary">{dict.common.learnMore}</ButtonLink>}
            />
            <EquipmentCards groups={equipment} locale={locale} limit={6} />
          </Container>
        </Section>
      )}

      {/* Testimonials — rendered only when real, consented reviews exist */}
      {testimonials.length > 0 && (
        <Section>
          <Container>
            <SectionHeading title={dict.home.reviewsTitle} />
            <div className="grid gap-8 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id} className="border-t border-line pt-6">
                  {/* Shown in the language the author wrote it in */}
                  <blockquote lang={t.language} className="font-display text-2xl">“{t.text}”</blockquote>
                  <figcaption className="mt-4 text-sm font-medium text-muted">{t.author}</figcaption>
                </figure>
              ))}
            </div>
          </Container>
        </Section>
      )}

      <FinalCta dict={dict} locale={locale} />
      <Faq dict={dict} locale={locale} />
      <ContactsBlock dict={dict} locale={locale} />
    </>
  );
}

function ServiceRow({ href, title, tagline, price, dict, locale }: {
  href: string; title: string; tagline: string; price?: Price; dict: Awaited<ReturnType<typeof getDictionary>>; locale: Locale;
}) {
  return (
    <li className="border-b border-line lg:col-span-3 lg:grid lg:grid-cols-subgrid">
      {/* Laptops: one line per service, so all seven fit on one screen. Half-width windows: the text goes under the name. */}
      <Link href={href} className="group grid gap-x-8 gap-y-1 py-5 transition-colors hover:bg-surface/60 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:py-4 lg:col-span-3 lg:grid-cols-subgrid lg:py-3.5">
        <span className="font-display text-[1.75rem] leading-tight text-balance xl:text-[2.125rem]">{title}</span>
        <span className="text-base text-pretty text-muted sm:row-start-2 lg:row-start-auto">{nb(tagline)}</span>
        <span className="mt-1 flex items-center justify-between gap-4 sm:row-span-2 sm:mt-0 sm:justify-end lg:row-span-1">
          {price ? <PriceTag price={price} dict={dict} locale={locale} size="row" /> : <span className="text-base whitespace-nowrap text-muted">{dict.common.individual}</span>}
          <ArrowUpRight className="size-5 shrink-0 lg:size-6 text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
        </span>
      </Link>
    </li>
  );
}
