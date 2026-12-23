import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categorySlug, localizedPath } from "@/i18n/config";
import { categories } from "@/content/services";
import { getServices } from "@/lib/server/content";
import { ButtonLink, Container, PageHeader, Section, sectionTitle } from "@/components/ui";
import { PriceTag } from "@/components/ui/PriceTag";
import { CategoryIcon } from "@/components/ui/Icon";
import { FinalCta } from "@/components/sections/Blocks";
import { Estimator } from "@/components/sections/Estimator";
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

  const line = (id: string) => {
    const s = services.find((x) => x.id === id && x.price.amount != null);
    return s ? { id: s.id, title: s.title[locale], amount: s.price.amount! } : undefined;
  };
  const hourly = line("vocal-backing-track");

  return (
    <>
      <PageHeader title={dict.pricing.title} subtitle={dict.pricing.subtitle} />

      {hourly && (
        <Section>
          <Container>
            <Estimator
              locale={locale}
              hourly={hourly}
              lines={["vocal-processing", "vocal-mix", "mastering"].map(line).filter((l) => !!l)}
              initial={["vocal-mix", "mastering"]}
              note={dict.common.priceDisclaimer}
              cta={dict.hero.primary}
              href={localizedPath(locale, "booking")}
            />
          </Container>
        </Section>
      )}

      <Section>
        <Container>
          <h2 className={`mb-8 ${sectionTitle}`}>{dict.pricing.fixedTitle}</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            {pricedCats.map((c) => {
              const list = services.filter((s) => s.categoryId === c.id);
              // One price for every format is said once, in the card's heading.
              const same = list.every((s) => JSON.stringify(s.price) === JSON.stringify(list[0].price));
              return (
              <div key={c.id} className="card flex flex-col overflow-hidden">
                <div className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-5">
                  <CategoryIcon name={c.icon} className="size-5 text-accent-ink" />
                  <h3 className="mr-auto text-2xl">{c.title[locale]}</h3>
                  {same && <PriceTag price={list[0].price} dict={dict} locale={locale} />}
                </div>
                <ul className="flex flex-1 flex-col divide-y divide-line">
                  {list.map((s) => (
                      <li key={s.id} className="flex flex-1 flex-col">
                        <Link
                          href={localizedPath(locale, "services", { slug: categorySlug(c.id, locale), hash: s.id })}
                          className="flex flex-1 flex-col justify-center gap-1 px-6 py-4 transition-colors hover:bg-fg/[0.02] sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                        >
                          <span className="text-lg">{s.title[locale]}</span>
                          {!same && <PriceTag price={s.price} dict={dict} locale={locale} />}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
              );
            })}
          </div>
          <p className="mt-4 max-w-3xl text-base text-muted">{dict.pricing.draftNote}</p>
        </Container>
      </Section>

      <Section>
        <Container>
          <h2 className={sectionTitle}>{dict.pricing.individualTitle}</h2>
          <p className="mt-5 mb-8 max-w-2xl text-lg text-pretty text-muted">{nb(dict.pricing.individualText)}</p>
          <ul className="border-t border-line-strong">
            {individualCats.map((c) => {
              const first = services.find((s) => s.categoryId === c.id);
              return (
                <li key={c.id} className="grid gap-x-8 gap-y-2 border-b border-line py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center">
                  <h3 className="text-[1.75rem] leading-tight lg:text-4xl">{c.title[locale]}</h3>
                  <p className="text-base text-pretty text-muted lg:text-lg">{nb(c.tagline[locale])}</p>
                  <ButtonLink href={localizedPath(locale, "booking", { query: { service: first?.id ?? "" } })} variant="secondary" className="mt-3 justify-self-start md:mt-0">
                    {dict.common.discussProject}
                  </ButtonLink>
                </li>
              );
            })}
          </ul>
        </Container>
      </Section>

      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
