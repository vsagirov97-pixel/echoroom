import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Clock, Info } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categoryIdBySlug, categorySlug, isLocale, localizedPath, locales } from "@/i18n/config";
import { serviceCategorySlugs } from "@/content/slugs";
import { genres, getCategory, productionStages, servicesIn } from "@/content/services";
import { portfolioTracks } from "@/content/site";
import { Badge, ButtonLink, Container, Eyebrow, Section } from "@/components/ui";
import { CategoryIcon } from "@/components/ui/Icon";
import { PriceTag } from "@/components/ui/PriceTag";
import { CheckList, FinalCta } from "@/components/sections/Blocks";
import { PortfolioGrid } from "@/components/sections/PortfolioGrid";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/seo";
import type { BookingMode, PortfolioCategory } from "@/content/types";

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

export default async function CategoryPage({ params }: PageProps<"/[lang]/services/[slug]">) {
  const { locale, category } = await resolve(params);
  const dict = await getDictionary(locale);
  const items = servicesIn(category.id);
  const works = portfolioTracks.filter((t) => portfolioFor[category.id]?.includes(t.category));
  const showBeforeAfter = category.id === "mixing";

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
        <div aria-hidden className="pointer-events-none absolute -top-40 right-0 h-96 w-[50rem] rounded-full bg-violet/15 blur-3xl" />
        <Container className="relative pt-28 pb-12 md:pt-36 md:pb-16">
          <nav aria-label="Breadcrumb" className="mb-8 text-sm text-subtle">
            <Link href={localizedPath(locale, "services")} className="hover:text-fg">
              {dict.nav.services}
            </Link>
            <span aria-hidden> / </span>
            <span className="text-muted">{category.title[locale]}</span>
          </nav>
          <span className="mb-6 inline-flex size-14 items-center justify-center rounded-2xl border border-line bg-surface text-violet-soft">
            <CategoryIcon name={category.icon} className="size-6" />
          </span>
          <h1 className="max-w-4xl text-4xl font-semibold md:text-6xl">{category.title[locale]}</h1>
          <p className="mt-5 max-w-3xl text-lg text-muted md:text-xl">{category.intro[locale]}</p>
          <ButtonLink
            href={localizedPath(locale, "booking", { query: { service: items[0]?.id ?? "" } })}
            size="lg"
            className="mt-8"
          >
            {ctaFor(category.bookingMode, dict)}
            <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </Container>
      </div>

      {category.note && (
        <Container className="pt-10">
          <div className="flex gap-4 rounded-2xl border border-blue/30 bg-blue/5 p-5 md:p-6">
            <Info className="mt-0.5 size-5 shrink-0 text-blue-soft" aria-hidden />
            <p className="text-fg/90">{category.note[locale]}</p>
          </div>
        </Container>
      )}

      {category.id === "fullProduction" && (
        <Section className="pb-0">
          <Container>
            <Eyebrow>{dict.services.stagesTitle}</Eyebrow>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {productionStages.map((st, i) => (
                <li key={i} className="card flex items-center gap-4 p-4">
                  <span className="font-display text-lg font-semibold text-violet-soft tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span>{st.title[locale]}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-muted">{dict.services.stagesNote}</p>
          </Container>
        </Section>
      )}

      {category.id === "arrangement" && (
        <Section className="pb-0">
          <Container>
            <Eyebrow>{dict.services.genresTitle}</Eyebrow>
            <ul className="mt-4 flex flex-wrap gap-2">
              {genres.map((g) => (
                <li key={g}>
                  <Badge className="px-4 py-1.5 text-sm">{g}</Badge>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted">{dict.services.genresNote}</p>
          </Container>
        </Section>
      )}

      <Section>
        <Container>
          <h2 className="mb-8 text-2xl font-semibold md:text-3xl">{dict.services.servicesInCategory}</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {items.map((s) => (
              <article key={s.id} id={s.id} className="card flex scroll-mt-28 flex-col p-6 md:p-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <h3 className="text-xl font-semibold">{s.title[locale]}</h3>
                  <div className="shrink-0">
                    <PriceTag price={s.price} dict={dict} locale={locale} />
                  </div>
                </div>
                <p className="mt-3 text-muted">{s.description[locale]}</p>
                <div className="mt-6">
                  <h4 className="mb-3 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-subtle">{dict.common.included}</h4>
                  <CheckList items={s.includes.map((i) => i[locale])} />
                </div>
                <p className="mt-6 flex items-center gap-2 text-sm text-muted">
                  <Clock className="size-4 text-subtle" aria-hidden />
                  {s.duration[locale]}
                </p>
                <div className="mt-6 flex flex-1 items-end">
                  <ButtonLink href={localizedPath(locale, "booking", { query: { service: s.id } })} variant="secondary" className="w-full sm:w-auto">
                    {ctaFor(s.bookingMode, dict)}
                  </ButtonLink>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-6 max-w-3xl text-sm text-muted">{dict.common.priceDisclaimer}</p>
        </Container>
      </Section>

      {(works.length > 0 || showBeforeAfter) && (
        <Section className="pt-0">
          <Container>
            <h2 className="mb-8 text-2xl font-semibold md:text-3xl">
              {showBeforeAfter ? dict.services.beforeAfterTitle : dict.home.worksTitle}
            </h2>
            <PortfolioGrid
              tracks={works}
              withFilter={false}
              categoryLabels={dict.portfolio.categories}
              playerLabels={dict.player}
              emptyText={showBeforeAfter ? dict.services.beforeAfterEmpty : dict.portfolio.empty}
            />
          </Container>
        </Section>
      )}

      <FinalCta dict={dict} locale={locale} />
    </>
  );
}

