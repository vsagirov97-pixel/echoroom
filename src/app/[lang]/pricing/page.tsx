import type { Metadata } from "next";
import clsx from "clsx";
import { Info } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categorySlug, localizedPath } from "@/i18n/config";
import { categories } from "@/content/services";
import { getServices } from "@/lib/server/content";
import { ButtonLink, Container, PageHeader, Section, sectionTitle } from "@/components/ui";
import { PriceTag } from "@/components/ui/PriceTag";
import { CategoryIcon } from "@/components/ui/Icon";
import { FinalCta } from "@/components/sections/Blocks";
import { nb } from "@/lib/typography";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "pricing", title: dict.meta.pricingTitle, description: dict.meta.pricingDescription });
}

export default async function PricingPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const services = await getServices();
  const pricedCats = categories.filter((c) => services.some((s) => s.categoryId === c.id && s.price.type !== "individual"));
  const individualCats = categories.filter((c) => !pricedCats.includes(c));
  // The last card stretches over the free cells, so the grid has no hole at the end.
  const lastCard = clsx(individualCats.length % 2 === 1 && "sm:last:col-span-2", ["lg:last:col-span-1", "lg:last:col-span-3", "lg:last:col-span-2"][individualCats.length % 3]);

  return (
    <>
      <PageHeader title={dict.pricing.title} subtitle={dict.pricing.subtitle} />

      <Container className="pt-10">
        <div role="note" className="flex gap-4 rounded-2xl border border-accent/30 bg-accent/5 p-5 md:p-6">
          <Info className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden />
          <p className="text-fg/90">{dict.common.priceDisclaimer}</p>
        </div>
      </Container>

      <Section className="pt-12">
        <Container>
          <h2 className={`mb-8 ${sectionTitle}`}>{dict.pricing.fixedTitle}</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            {pricedCats.map((c) => (
              <div key={c.id} className="card overflow-hidden">
                <div className="flex items-center gap-3 border-b border-line px-6 py-5">
                  <CategoryIcon name={c.icon} className="size-5 text-accent-ink" />
                  <h3 className="text-2xl">{c.title[locale]}</h3>
                </div>
                <ul className="divide-y divide-line">
                  {services
                    .filter((s) => s.categoryId === c.id)
                    .map((s) => (
                      <li key={s.id}>
                        <Link
                          href={localizedPath(locale, "services", { slug: categorySlug(c.id, locale), hash: s.id })}
                          className="flex flex-col gap-1 px-6 py-4 transition-colors hover:bg-fg/[0.02] sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                        >
                          <span className="text-lg">{s.title[locale]}</span>
                          <PriceTag price={s.price} dict={dict} locale={locale} />
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-base text-subtle">{dict.pricing.draftNote}</p>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container>
          <h2 className={sectionTitle}>{dict.pricing.individualTitle}</h2>
          <p className="mt-5 mb-8 max-w-2xl text-lg text-pretty text-muted">{nb(dict.pricing.individualText)}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {individualCats.map((c) => {
              const first = services.find((s) => s.categoryId === c.id);
              return (
                <div key={c.id} className={clsx("card flex flex-col p-6", lastCard)}>
                  <CategoryIcon name={c.icon} className="size-6 text-accent-ink" />
                  <h3 className="mt-5 text-2xl">{c.title[locale]}</h3>
                  <p className="mt-2 flex-1 text-base text-pretty text-muted">{nb(c.tagline[locale])}</p>
                  <p className="mt-5 text-base font-medium text-muted">{dict.common.individual}</p>
                  <ButtonLink
                    href={localizedPath(locale, "booking", { query: { service: first?.id ?? "" } })}
                    variant="secondary"
                    size="sm"
                    className="mt-4 self-start"
                  >
                    {dict.common.discussProject}
                  </ButtonLink>
                </div>
              );
            })}
          </div>
        </Container>
      </Section>

      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
