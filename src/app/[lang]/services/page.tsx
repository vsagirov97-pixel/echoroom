import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categories, servicesIn } from "@/content/services";
import { Container, PageHeader, Section } from "@/components/ui";
import { CategoryCard } from "@/components/sections/ServiceCards";
import { FinalCta } from "@/components/sections/Blocks";
import { pageMetadata } from "@/lib/seo";
import type { Price } from "@/content/types";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "services", title: dict.meta.servicesTitle, description: dict.meta.servicesDescription });
}

/** Lowest numeric price in a category, or "individual" when none is priced. */
function minPrice(categoryId: string): Price {
  const priced = servicesIn(categoryId).filter((s) => s.price.amount != null);
  if (!priced.length) return { type: "individual", draft: true };
  return priced.reduce((a, b) => (a.price.amount! <= b.price.amount! ? a : b)).price;
}

export default async function ServicesPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <>
      <PageHeader title={dict.services.title} subtitle={dict.services.subtitle} />
      <Section>
        <Container>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => (
              <CategoryCard key={c.id} category={c} locale={locale} dict={dict} minPrice={minPrice(c.id)} />
            ))}
          </div>
        </Container>
      </Section>
      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
