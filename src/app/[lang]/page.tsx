import type { Metadata } from "next";
import { ArrowRight, Sparkles } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categorySlug, localizedPath } from "@/i18n/config";
import { categories, productionStages, services } from "@/content/services";
import { portfolioTracks, testimonials } from "@/content/site";
import { Badge, ButtonLink, Container, Section, SectionHeading } from "@/components/ui";
import { PriceTag } from "@/components/ui/PriceTag";
import { Hero } from "@/components/sections/Hero";
import { CategoryCard, ServicePreviewCard } from "@/components/sections/ServiceCards";
import { CheckList, ContactsBlock, Faq, FaqJsonLd, FinalCta, Steps } from "@/components/sections/Blocks";
import { PortfolioGrid } from "@/components/sections/PortfolioGrid";
import { LocalBusinessJsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "home", title: dict.meta.homeTitle, description: dict.meta.homeDescription });
}

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const popular = services.filter((s) => s.popular).slice(0, 6);
  const priced = services.filter((s) => s.price.type !== "individual");
  const pricePreview = ["vocal-backing-track", "vocal-processing", "vocal-mix", "mastering"]
    .map((id) => priced.find((s) => s.id === id))
    .filter((s) => !!s);

  return (
    <>
      <LocalBusinessJsonLd locale={locale} />
      <FaqJsonLd dict={dict} />
      <Hero dict={dict} locale={locale} />

      {/* Advantages */}
      <Section className="pt-8">
        <Container>
          <SectionHeading title={dict.home.advantagesTitle} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {dict.home.advantages.map((a, i) => (
              <div key={a.title} className="card p-6">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent-gradient font-display text-sm font-semibold">
                  {i + 1}
                </span>
                <h3 className="mt-5 text-lg font-semibold">{a.title}</h3>
                <p className="mt-2 text-sm text-muted">{a.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {/* Popular services */}
      <Section>
        <Container>
          <SectionHeading
            title={dict.home.popularTitle}
            subtitle={dict.home.popularSubtitle}
            action={<ButtonLink href={localizedPath(locale, "services")} variant="secondary">{dict.common.allServices}</ButtonLink>}
          />
          <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3">
            {popular.map((s) => (
              <div key={s.id} className="w-[82%] shrink-0 snap-start md:w-auto">
                <ServicePreviewCard service={s} locale={locale} dict={dict} />
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {/* From scratch */}
      <Section>
        <Container>
          <div className="relative grid gap-10 overflow-hidden rounded-[28px] border border-line bg-elevated p-6 md:p-12 lg:grid-cols-2 lg:gap-16">
            <div aria-hidden className="absolute -top-24 -left-24 size-80 rounded-full bg-violet/20 blur-3xl" />
            <div className="relative">
              <Badge tone="accent">
                <Sparkles className="size-3" aria-hidden />
                {dict.home.fromScratchEyebrow}
              </Badge>
              <h2 className="mt-5 text-3xl font-semibold md:text-5xl">{dict.home.fromScratchTitle}</h2>
              <p className="mt-5 text-lg text-muted">{dict.home.fromScratchText}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href={localizedPath(locale, "booking", { query: { service: "full-production" } })} size="lg">
                  {dict.common.discussProject}
                  <ArrowRight className="size-4" aria-hidden />
                </ButtonLink>
                <ButtonLink href={localizedPath(locale, "services", { slug: categorySlug("fullProduction", locale) })} size="lg" variant="secondary">
                  {dict.common.learnMore}
                </ButtonLink>
              </div>
            </div>
            <ol className="relative grid grid-cols-1 gap-2 sm:grid-cols-2">
              {productionStages.map((st, i) => (
                <li key={i} className="flex items-center gap-3 rounded-xl border border-line bg-canvas/40 px-4 py-3 text-sm">
                  <span className="font-display text-xs font-semibold text-violet-soft tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  {st.title[locale]}
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </Section>

      {/* Vocal recording */}
      <Section>
        <Container className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="order-2 lg:order-1">
            <div className="grid grid-cols-2 gap-3">
              {categories
                .filter((c) => ["vocal", "mixing", "repertoire", "arrangement"].includes(c.id))
                .map((c) => (
                  <CategoryCard key={c.id} category={c} locale={locale} dict={dict} />
                ))}
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <Badge tone="accent">{dict.home.vocalEyebrow}</Badge>
            <h2 className="mt-5 text-3xl font-semibold md:text-5xl">{dict.home.vocalTitle}</h2>
            <p className="mt-5 text-lg text-muted">{dict.home.vocalText}</p>
            <div className="mt-6">
              <CheckList items={dict.home.vocalPoints} />
            </div>
            <ButtonLink href={localizedPath(locale, "booking", { query: { service: "vocal-backing-track" } })} size="lg" className="mt-8">
              {dict.common.bookTime}
            </ButtonLink>
          </div>
        </Container>
      </Section>

      {/* Works */}
      <Section id="works">
        <Container>
          <SectionHeading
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

      {/* Prices */}
      <Section>
        <Container>
          <SectionHeading
            title={dict.home.pricesTitle}
            subtitle={dict.home.pricesSubtitle}
            action={<ButtonLink href={localizedPath(locale, "pricing")} variant="secondary">{dict.home.pricesAll}</ButtonLink>}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {pricePreview.map((s) => (
              <div key={s.id} className="card flex flex-col p-6">
                <h3 className="text-base font-semibold">{s.title[locale]}</h3>
                <div className="mt-6">
                  <PriceTag price={s.price} dict={dict} locale={locale} size="lg" />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-3xl text-sm text-muted">{dict.common.priceDisclaimer}</p>
        </Container>
      </Section>

      <Steps dict={dict} />

      {/* Testimonials — rendered only when real, consented reviews exist */}
      {testimonials.length > 0 && (
        <Section>
          <Container>
            <SectionHeading title={dict.home.reviewsTitle} />
            <div className="grid gap-4 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id} className="card p-6">
                  <blockquote className="text-muted">“{t.text}”</blockquote>
                  <figcaption className="mt-4 text-sm font-medium">{t.author}</figcaption>
                </figure>
              ))}
            </div>
          </Container>
        </Section>
      )}

      <Faq dict={dict} />
      <ContactsBlock dict={dict} locale={locale} />
      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
