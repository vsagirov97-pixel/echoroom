import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { categories } from "@/content/services";
import { getServices } from "@/lib/server/content";
import { Container, PageHeader, Section } from "@/components/ui";
import { ServiceTile } from "@/components/sections/ServiceTile";
import { FinalCta } from "@/components/sections/Blocks";
import { pageMetadata } from "@/lib/seo";
import { minPrice } from "@/lib/min-price";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "services", title: dict.meta.servicesTitle, description: dict.meta.servicesDescription });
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
          {/* Two wide, three equal, two wide: every row ends on one line. */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-12">
            {categories.map((c, i) => (
              <ServiceTile key={c.id} category={c} locale={locale} dict={dict} price={minPrice(services, c.id)} className={["lg:col-span-7", "lg:col-span-5", "lg:col-span-4", "lg:col-span-4", "lg:col-span-4", "lg:col-span-5", "md:col-span-2 lg:col-span-7"][i]} />
            ))}
          </div>
        </Container>
      </Section>
      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
