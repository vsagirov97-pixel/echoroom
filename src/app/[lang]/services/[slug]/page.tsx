import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Check, Clock } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import type { Dictionary } from "@/i18n/dictionaries";
import { categoryIdBySlug, categorySlug, isLocale, localizedPath, locales, type Locale } from "@/i18n/config";
import { serviceCategorySlugs } from "@/content/slugs";
import { categories, genres, getCategory, productionStages } from "@/content/services";
import { getPortfolio, getServices } from "@/lib/server/content";
import { Badge, ButtonLink, Container, Section, sectionTitle } from "@/components/ui";
import { PriceTag, priceLabel } from "@/components/ui/PriceTag";
import { PhotoHero } from "@/components/sections/PhotoHero";
import { scenes } from "@/content/scenes";
import { ServiceTile } from "@/components/sections/ServiceTile";
import { minPrice } from "@/lib/min-price";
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
  const all = await getServices();
  const items = all.filter((s) => s.categoryId === category.id);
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

      <PhotoHero
        image={scenes[category.id]}
        title={category.title[locale]}
        text={category.intro[locale]}
        above={
          <nav aria-label="Breadcrumb" className="mb-4 text-base text-muted">
            <Link href={localizedPath(locale, "services")} className="underline-offset-4 hover:underline">{dict.nav.services}</Link>
          </nav>
        }
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
          <ButtonLink href={localizedPath(locale, "booking", { query: { service: items[0]?.id ?? "" } })} size="lg">{ctaFor(category.bookingMode, dict)}</ButtonLink>
          <span className="text-xl font-semibold text-accent-soft">{priceLabel(minPrice(items, category.id), dict, locale)}</span>
        </div>
      </PhotoHero>

      {category.id === "fullProduction" && (
        <Section>
          <Container>
            <h2 className={sectionTitle}>{dict.services.stagesTitle}</h2>
            <ol className="mt-10 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
              {productionStages.map((st, i) => (
                <li key={i} className="flex items-baseline gap-4 border-t border-line-strong py-5 sm:last:col-span-2">
                  <span className="w-9 shrink-0 font-display text-2xl text-accent tabular-nums">{i + 1}</span>
                  <span className="text-lg leading-snug font-semibold">{st.title[locale]}</span>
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
          {items.length > 1 && (
            <div className="mb-8 grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-end lg:gap-12">
              <h2 className={sectionTitle}>{dict.services.servicesInCategory}</h2>
              {category.note && <p className="text-lg text-pretty text-muted">{nb(category.note[locale])}</p>}
            </div>
          )}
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
            items.length === 1 ? <OneService s={items[0]} note={category.note?.[locale]} dict={dict} locale={locale} /> : (
            <ul className="border-t border-line-strong">
              {items.map((s) => (
                <li key={s.id} id={s.id} className="scroll-mt-28 border-b border-line">
                  <Link href={localizedPath(locale, "booking", { query: { service: s.id } })} className="group grid gap-x-10 gap-y-3 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_13rem_1.25rem] lg:items-center">
                    <span>
                      <span className="block font-display text-[1.75rem] leading-tight group-hover:text-accent-ink">{s.title[locale]}</span>
                      <span className="mt-1.5 block text-base text-pretty text-muted">{nb(s.description[locale])}</span>
                    </span>
                    <span className="flex flex-col gap-1.5">
                      {s.includes.map((x) => (
                        <span key={x.ru} className="flex gap-3 text-base text-muted"><Check className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden />{x[locale]}</span>
                      ))}
                    </span>
                    <span className="lg:text-right"><PriceTag price={s.price} dict={dict} locale={locale} /></span>
                    <ArrowUpRight className="hidden size-5 text-subtle group-hover:text-accent lg:block" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            )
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

      <Section>
        <Container>
          <h2 className={`mb-8 ${sectionTitle}`}>{otherServices[locale]}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((n) => categories[(categories.findIndex((c) => c.id === category.id) + n) % categories.length]).map((c) => (
              <ServiceTile key={c.id} heading="h3" category={c} price={minPrice(all, c.id)} dict={dict} locale={locale} />
            ))}
          </div>
        </Container>
      </Section>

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

/** The only service of its direction: what is included, how long it takes and what to know beforehand. */
function OneService({ s, note, dict, locale }: { s: ServiceItem; note?: string; dict: Dictionary; locale: Locale }) {
  return (
    <div id={s.id} className="grid scroll-mt-28 gap-8 lg:grid-cols-[2fr_3fr] lg:gap-12">
      <div>
        <h2 className={sectionTitle}>{dict.common.included}</h2>
        <p className="mt-5 text-lg text-pretty text-muted">{nb(s.description[locale])}</p>
        <Duration text={s.duration[locale]} />
      </div>
      <div>
        <ul className="border-t border-line-strong">
          {s.includes.map((x, i) => (
            <li key={i} className="flex items-center gap-5 border-b border-line py-6 font-display text-2xl leading-tight lg:text-3xl">
              <Check className="size-6 shrink-0 text-accent-ink" aria-hidden />
              {nb(x[locale])}
            </li>
          ))}
        </ul>
        {note && <p className="mt-6 text-base text-pretty text-muted">{nb(note)}</p>}
      </div>
    </div>
  );
}

const otherServices = { ru: "Другие услуги", lv: "Citi pakalpojumi", en: "Other services" } as const;
