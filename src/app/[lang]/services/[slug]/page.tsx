import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Check, Clock, Info } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import type { Dictionary } from "@/i18n/dictionaries";
import { categoryIdBySlug, categorySlug, isLocale, localizedPath, locales, type Locale } from "@/i18n/config";
import { serviceCategorySlugs } from "@/content/slugs";
import { genres, getCategory, productionStages } from "@/content/services";
import { getPortfolio, getServices } from "@/lib/server/content";
import { Badge, ButtonLink, Container, Section, pageTitle, sectionTitle } from "@/components/ui";
import { PriceTag } from "@/components/ui/PriceTag";
import { CheckList, FinalCta } from "@/components/sections/Blocks";
import { PortfolioGrid } from "@/components/sections/PortfolioGrid";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { nb } from "@/lib/typography";
import { pageMetadata } from "@/lib/seo";
import type { BookingMode, PortfolioCategory, ServiceItem } from "@/content/types";

export async function generateStaticParams({ params }: { params: { lang: string } }) {
  const lang = isLocale(params.lang) ? params.lang : locales[0];
  return Object.values(serviceCategorySlugs).map((s) => ({ slug: s[lang] }));
}

async function resolve(params: Promise<{ slug: string }>) {
  const locale = await getLocale();
  const { slug } = await params;
  const id = categoryIdBySlug(slug, locale);
  const category = id ? getCategory(id) : undefined;
  if (!category) notFound();
  return { locale, category };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/services/[slug]">): Promise<Metadata> {
  const { locale, category } = await resolve(params);
  return pageMetadata({
    locale,
    route: "services",
    title: `${category.title[locale]} — Rīga`,
    description: category.intro[locale].slice(0, 160),
    slugFor: (l) => categorySlug(category.id, l),
  });
}

const portfolioFor: Record<string, PortfolioCategory[]> = {
  vocal: ["vocal"],
  mixing: ["mixing", "processing"],
  arrangement: ["arrangement"],
  composition: ["music"],
  fullProduction: ["fullCycle"],
};

function ctaFor(mode: BookingMode, dict: Awaited<ReturnType<typeof getDictionary>>) {
  return mode === "calendar" ? dict.common.bookTime : mode === "order" ? dict.common.requestService : dict.common.discussProject;
}

/**
 * The slug is request data when this route is built without a known URL (background
 * regeneration), so the page body sits behind Suspense. Known slugs are still fully prerendered.
 */
export default function CategoryPage({ params }: PageProps<"/[lang]/services/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: { params: Promise<{ slug: string }> }) {
  const { locale, category } = await resolve(params);
  const dict = await getDictionary(locale);
  const items = (await getServices()).filter((s) => s.categoryId === category.id);
  const works = (await getPortfolio()).filter((t) => portfolioFor[category.id]?.includes(t.category));
  const showBeforeAfter = category.id === "mixing";
  // Formats that differ only in name are listed once, with their common terms beside them.
  const terms = (s: ServiceItem) => JSON.stringify([s.price, s.includes, s.duration, s.bookingMode]);
  const uniform = items.length > 2 && items.every((s) => terms(s) === terms(items[0]));

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: dict.nav.home, path: localizedPath(locale, "home") },
          { name: dict.nav.services, path: localizedPath(locale, "services") },
          { name: category.title[locale], path: localizedPath(locale, "services", { slug: categorySlug(category.id, locale) }) },
        ]}
      />

      <div className="relative overflow-hidden border-b border-line">
        <Container className="relative pt-28 pb-10 md:pt-32 md:pb-12">
          <nav aria-label="Breadcrumb" className="mb-5 text-sm text-subtle">
            <Link href={localizedPath(locale, "services")} className="hover:text-fg">
              {dict.nav.services}
            </Link>
            <span aria-hidden> / </span>
            <span className="text-muted">{category.title[locale]}</span>
          </nav>
          <div className="flex flex-col items-start gap-8 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
            <div>
              <h1 className={pageTitle}>{nb(category.title[locale])}</h1>
              <p className="mt-5 max-w-3xl text-lg text-pretty text-muted">{nb(category.intro[locale])}</p>
            </div>
            <ButtonLink href={localizedPath(locale, "booking", { query: { service: items[0]?.id ?? "" } })} size="lg" className="shrink-0">
              {ctaFor(category.bookingMode, dict)}
            </ButtonLink>
          </div>
        </Container>
      </div>

      {category.note && (
        <Container className="pt-10">
          <div className="flex gap-4 rounded-2xl border border-accent/30 bg-accent/5 p-5 md:p-6">
            <Info className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden />
            <p className="text-fg/90">{category.note[locale]}</p>
          </div>
        </Container>
      )}

      {category.id === "fullProduction" && (
        <Section>
          <Container>
            <h2 className={sectionTitle}>{dict.services.stagesTitle}</h2>
            <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {productionStages.map((st, i) => (
                <li key={i} className="card flex items-center p-5 sm:last:col-span-2">
                  <span className="text-lg leading-snug">{st.title[locale]}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-base text-muted">{dict.services.stagesNote}</p>
          </Container>
        </Section>
      )}

      {category.id === "arrangement" && (
        <Section>
          <Container>
            <div className="grid gap-6 lg:grid-cols-[2fr_3fr] lg:gap-12">
              <h2 className={sectionTitle}>{dict.services.genresTitle}</h2>
              <div className="lg:pt-3">
                <ul className="flex flex-wrap gap-2">
                  {genres[locale].map((g) => (
                    <li key={g}>
                      <Badge className="px-4 py-1.5 text-base">{g}</Badge>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-base text-muted">{dict.services.genresNote}</p>
              </div>
            </div>
          </Container>
        </Section>
      )}

      <Section>
        <Container>
          {items.length > 1 && <h2 className={`mb-8 ${sectionTitle}`}>{dict.services.servicesInCategory}</h2>}
          {uniform ? (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
              <ul className="rounded-sm bg-surface px-5 py-2 md:px-8">
                {items.map((s) => (
                  <li key={s.id} id={s.id} className="scroll-mt-28 border-b border-line-strong/50 last:border-b-0">
                    <Link href={localizedPath(locale, "booking", { query: { service: s.id } })} className="group flex items-center justify-between gap-6 py-4">
                      <span>
                        <span className="block font-display text-2xl leading-tight group-hover:text-accent-ink">{s.title[locale]}</span>
                        <span className="mt-1 block text-base text-pretty text-muted">{nb(s.description[locale])}</span>
                      </span>
                      <ArrowUpRight className="size-5 shrink-0 text-subtle group-hover:text-accent" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
              <aside className="card flex flex-col p-6 md:p-8">
                <PriceTag price={items[0].price} dict={dict} locale={locale} size="lg" />
                <h3 className="mt-6 mb-3 font-sans text-lg font-semibold">{dict.common.included}</h3>
                <CheckList items={items[0].includes.map((x) => x[locale])} />
                <Duration text={items[0].duration[locale]} />
                <ButtonLink href={localizedPath(locale, "booking", { query: { service: items[0].id } })} className="mt-6 w-full">
                  {ctaFor(items[0].bookingMode, dict)}
                </ButtonLink>
                {/* The photo takes the height that is left, so both columns end on one line. */}
                <div className="relative mt-6 hidden min-h-56 flex-1 overflow-hidden rounded-sm lg:block">
                  <Image src="/images/studio-mic-tall.jpg" alt="" fill sizes="(min-width: 1024px) 35vw, 1px" className="object-cover object-[20%_70%]" />
                </div>
              </aside>
            </div>
          ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {items.map((s, i) =>
              i === items.length - 1 && i % 2 === 0 ? (
                <WideService key={s.id} s={s} only={items.length === 1} category={category.title[locale]} dict={dict} locale={locale} />
              ) : (
                // Neighbours share rows, so prices, lists and buttons stand on one level.
                <article key={s.id} id={s.id} className="card row-span-5 grid scroll-mt-28 grid-rows-subgrid gap-0 p-6 md:p-8">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <h3 className="text-2xl text-balance xl:text-[1.75rem]">{s.title[locale]}</h3>
                    <div className="shrink-0">
                      <PriceTag price={s.price} dict={dict} locale={locale} />
                    </div>
                  </div>
                  <p className="mt-3 text-pretty text-muted">{nb(s.description[locale])}</p>
                  <div className="mt-6">
                    <h4 className="mb-3 font-sans text-base font-semibold">{dict.common.included}</h4>
                    <CheckList items={s.includes.map((x) => x[locale])} />
                  </div>
                  <Duration text={s.duration[locale]} />
                  <div className="mt-6">
                    <ButtonLink href={localizedPath(locale, "booking", { query: { service: s.id } })} variant="secondary" className="w-full sm:w-auto">
                      {ctaFor(s.bookingMode, dict)}
                    </ButtonLink>
                  </div>
                </article>
              ),
            )}
          </div>
          )}
          <p className="mt-6 max-w-3xl text-base text-muted">{dict.common.priceDisclaimer}</p>
        </Container>
      </Section>

      {works.length > 0 && (
        <Section>
          <Container>
            <h2 className={`mb-8 ${sectionTitle}`}>
              {showBeforeAfter ? dict.services.beforeAfterTitle : dict.home.worksTitle}
            </h2>
            <PortfolioGrid
              tracks={works}
              withFilter={false}
              categoryLabels={dict.portfolio.categories}
              playerLabels={dict.player}
              emptyText={dict.portfolio.empty}
              moreText={dict.portfolio.more}
            />
          </Container>
        </Section>
      )}

      <FinalCta dict={dict} locale={locale} />
    </>
  );
}

function Duration({ text }: { text: string }) {
  return (
    <p className="mt-6 flex items-center gap-2 text-base text-muted">
      <Clock className="size-4 shrink-0 text-subtle" aria-hidden />
      {text}
    </p>
  );
}

/** A service with no neighbour takes the whole line: what it is on the left, what it includes on the right. */
function WideService({ s, only, category, dict, locale }: { s: ServiceItem; only: boolean; category: string; dict: Dictionary; locale: Locale }) {
  const Title = only ? "h2" : "h3";
  // The page is already named after the service: repeating the name says nothing new.
  const sameName = only && s.title[locale] === category;
  return (
    <article id={s.id} className="card grid scroll-mt-28 gap-8 p-6 md:p-8 lg:col-span-2 lg:grid-cols-2 lg:grid-rows-[1fr_auto] lg:gap-x-12 lg:p-12">
      <div className="flex flex-col items-start">
        <Title className={only ? "text-3xl text-balance md:text-4xl lg:text-[2.75rem]" : "text-2xl text-balance xl:text-[1.75rem]"}>{nb(sameName ? dict.common.included : s.title[locale])}</Title>
        <p className="mt-4 max-w-xl text-lg text-pretty text-muted">{nb(s.description[locale])}</p>
        <Duration text={s.duration[locale]} />
      </div>
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-l lg:border-line lg:pl-12">
        {!sameName && <h3 className="mb-4 font-sans text-lg font-semibold">{dict.common.included}</h3>}
        <ul className="divide-y divide-line border-y border-line">
          {s.includes.map((x, i) => (
            <li key={i} className="flex items-center gap-4 py-4 text-lg">
              <Check className="size-5 shrink-0 text-accent-ink" aria-hidden />
              {nb(x[locale])}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:gap-6">
        <ButtonLink href={localizedPath(locale, "booking", { query: { service: s.id } })} variant="secondary" className="w-full sm:w-auto">
          {ctaFor(s.bookingMode, dict)}
        </ButtonLink>
        <span className="sm:flex sm:h-11 sm:items-center">
          <PriceTag price={s.price} dict={dict} locale={locale} />
        </span>
      </div>
    </article>
  );
}
