import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categorySlug, localizedPath, type Locale } from "@/i18n/config";
import { categories, productionStages } from "@/content/services";
import { getEquipment, getPortfolio, getServices, getStudioPhotos, getTestimonials } from "@/lib/server/content";
import { EquipmentCards } from "@/components/sections/EquipmentCards";
import type { Price, ServiceItem } from "@/content/types";
import { Badge, ButtonLink, Container, Eyebrow, Section, SectionHeading } from "@/components/ui";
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
      <Marquee items={categories.map((c) => c.title[locale])} />

      {/* (01) Services index */}
      <Section>
        <Container>
          <SectionHeading
            eyebrow={dict.home.servicesEyebrow}
            index={1}
            title={dict.home.servicesTitle}
            subtitle={dict.home.servicesText}
            action={<ButtonLink href={localizedPath(locale, "services")} variant="secondary">{dict.common.allServices}</ButtonLink>}
          />
          <ul className="border-t border-line-strong">
            {categories.map((c, i) => (
              <ServiceRow key={c.id} index={i + 1} locale={locale} href={localizedPath(locale, "services", { slug: categorySlug(c.id, locale) })}
                title={c.title[locale]} tagline={c.tagline[locale]}
                price={minPrice(services, c.id)} dict={dict} />
            ))}
          </ul>
        </Container>
      </Section>

      {/* Full production feature */}
      <Section className="pt-0">
        <Container>
          <div className="grid overflow-hidden rounded-sm bg-surface lg:grid-cols-12">
            <div className="p-6 md:p-12 lg:col-span-7 lg:p-16">
              <Eyebrow>{dict.home.fromScratchEyebrow}</Eyebrow>
              <h2 className="text-[2.5rem] text-balance md:text-6xl">{nb(dict.home.fromScratchTitle)}</h2>
              <p className="mt-6 max-w-xl text-lg text-muted">{nb(dict.home.fromScratchText)}</p>
              <div className="mt-10 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href={localizedPath(locale, "booking", { query: { service: "full-production" } })} size="lg">
                  {dict.common.discussProject}
                  <ArrowRight className="size-4" aria-hidden />
                </ButtonLink>
                <ButtonLink href={localizedPath(locale, "services", { slug: categorySlug("fullProduction", locale) })} size="lg" variant="secondary">
                  {dict.common.learnMore}
                </ButtonLink>
              </div>
            </div>
            <ol className="border-t border-line p-6 md:p-12 lg:col-span-5 lg:border-t-0 lg:border-l lg:p-16">
              {productionStages.map((st, i) => (
                <li key={i} className="flex items-baseline gap-4 border-b border-line py-3 last:border-b-0">
                  <span className="w-6 shrink-0 text-xs font-semibold text-accent-ink tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-medium">{st.title[locale]}</span>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </Section>

      {/* (02) Works */}
      <Section id="works">
        <Container>
          <SectionHeading
            eyebrow={dict.home.worksEyebrow}
            index={2}
            title={dict.home.worksTitle}
            subtitle={dict.home.worksSubtitle}
            action={portfolioTracks.length ? <ButtonLink href={localizedPath(locale, "portfolio")} variant="secondary">{dict.nav.portfolio}</ButtonLink> : undefined}
          />
          <PortfolioGrid
            tracks={portfolioTracks}
            limit={3}
            withFilter={false}
            categoryLabels={dict.portfolio.categories}
            playerLabels={dict.player}
            emptyText={dict.home.worksEmpty}
          />
        </Container>
      </Section>

      {/* (03) Prices */}
      <Section>
        <Container>
          <SectionHeading
            eyebrow={dict.home.pricesEyebrow}
            index={3}
            title={dict.home.pricesTitle}
            subtitle={dict.home.pricesSubtitle}
            action={<ButtonLink href={localizedPath(locale, "pricing")} variant="secondary">{dict.home.pricesAll}</ButtonLink>}
          />
          <div className="grid border-t border-line-strong sm:grid-cols-2 lg:grid-cols-4">
            {pricePreview.map((s) => (
              <div key={s.id} className="row-span-3 grid grid-rows-subgrid content-start gap-0 border-b border-line py-8 sm:odd:pr-8 sm:even:pl-8 lg:border-r lg:border-b-0 lg:px-8 lg:odd:pr-8 lg:even:pl-8 lg:first:pl-0 lg:last:border-r-0">
                <h3 className="font-sans text-base font-semibold">{s.title[locale]}</h3>
                <div className="mt-5 sm:mt-10">
                  <PriceTag price={s.price} dict={dict} locale={locale} size="lg" />
                </div>
                {s.price.draft && (
                  <div className="mt-6">
                    <Badge>{dict.common.preliminary}</Badge>
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-sm text-muted">{dict.common.priceDisclaimer}</p>
        </Container>
      </Section>

      <Steps dict={dict} index={4} />

      {/* (05) About */}
      <Section>
        <Container className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="relative aspect-[4/5] overflow-hidden rounded-sm photo-placeholder">
              <Image src={aboutPhoto?.url ?? "/images/studio-control-room.jpg"} alt={aboutPhoto ? aboutPhoto.alt[locale] || aboutPhoto.alt.ru || "" : dict.home.aboutImageAlt} fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
            </div>
          </div>
          <div className="lg:col-span-7 lg:pl-8">
            <Eyebrow index={5}>{dict.home.aboutEyebrow}</Eyebrow>
            <h2 className="text-[2.5rem] text-balance md:text-6xl lg:text-7xl">{nb(dict.home.aboutTitle)}</h2>
            <p className="mt-6 max-w-xl text-lg text-muted">{nb(dict.home.aboutText)}</p>
            <dl className="mt-12 grid gap-x-8 border-t border-line sm:grid-cols-2">
              {dict.home.advantages.map((a) => (
                <div key={a.title} className="border-b border-line py-5">
                  <dt className="font-semibold">{a.title}</dt>
                  <dd className="mt-1 text-sm text-muted">{nb(a.text)}</dd>
                </div>
              ))}
            </dl>
            <ButtonLink href={localizedPath(locale, "about")} variant="secondary" className="mt-10">
              {dict.common.learnMore}
            </ButtonLink>
          </div>
        </Container>
      </Section>

      {/* Equipment — only what the owner listed in the admin panel; hidden while empty */}
      {equipment.length > 0 && (
        <Section className="pt-0">
          <Container>
            <SectionHeading
              eyebrow={dict.home.equipmentEyebrow}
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
      <Faq dict={dict} locale={locale} index={6} />
      <ContactsBlock dict={dict} locale={locale} index={7} />
    </>
  );
}

function Marquee({ items }: { items: string[] }) {
  const row = items.map((t) => (
    <span key={t} className="flex items-center gap-10 pr-10">
      <span className="font-display text-3xl whitespace-nowrap md:text-5xl">{t}</span>
      <span aria-hidden className="size-2 rounded-full bg-accent" />
    </span>
  ));
  return (
    <div className="inverse overflow-hidden py-6 md:py-8" aria-hidden>
      <div className="flex w-max animate-marquee motion-reduce:animate-none">
        {row}
        {row}
      </div>
    </div>
  );
}

function ServiceRow({ index, href, title, tagline, price, dict, locale }: {
  index: number; href: string; title: string; tagline: string; price?: Price; dict: Awaited<ReturnType<typeof getDictionary>>; locale: Locale;
}) {
  return (
    <li className="border-b border-line">
      <Link href={href} className="group grid gap-2 py-6 transition-colors hover:bg-surface/60 md:grid-cols-[2rem_minmax(0,1.15fr)_minmax(0,1fr)_13.5rem] md:items-center md:gap-6 md:py-7 lg:gap-8">
        <span className="text-xs font-semibold text-accent-ink tabular-nums">{String(index).padStart(2, "0")}</span>
        <span className="font-display text-[1.75rem] leading-tight text-balance md:text-2xl lg:text-3xl xl:text-4xl">{title}</span>
        <span className="text-base text-pretty text-muted">{nb(tagline)}</span>
        <span className="flex items-center justify-between gap-4 md:justify-end">
          {price ? <PriceTag price={price} dict={dict} locale={locale} /> : <span className="text-sm whitespace-nowrap text-muted">{dict.common.individual}</span>}
          <ArrowUpRight className="size-5 shrink-0 text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
        </span>
      </Link>
    </li>
  );
}
