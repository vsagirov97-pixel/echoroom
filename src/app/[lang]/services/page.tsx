import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categories } from "@/content/services";
import { getServices } from "@/lib/server/content";
import { Container, PageHeader, Section } from "@/components/ui";
import { CategoryCard } from "@/components/sections/ServiceCards";
import { FinalCta } from "@/components/sections/Blocks";
import { pageMetadata } from "@/lib/seo";
import type { Price, ServiceItem } from "@/content/types";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "services", title: dict.meta.servicesTitle, description: dict.meta.servicesDescription });
}

/** Lowest numeric price in a category, or "individual" when none is priced. */
function minPrice(services: ServiceItem[], categoryId: string): Price {
  const priced = services.filter((s) => s.categoryId === categoryId).filter((s) => s.price.amount != null);
  if (!priced.length) return { type: "individual", draft: true };
  return priced.reduce((a, b) => (a.price.amount! <= b.price.amount! ? a : b)).price;
}

export default async function ServicesPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const services = await getServices();
  return (
    <>
      <PageHeader title={dict.services.title} subtitle={dict.services.subtitle} />
      <Section>
        <Container>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c, i) => (
              <CategoryCard key={c.id} category={c} locale={locale} dict={dict} minPrice={minPrice(services, c.id)} wide={i === categories.length - 1 && i % 3 === 0} />
            ))}
          </div>
        </Container>
      </Section>
      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
