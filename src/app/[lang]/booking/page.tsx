import type { Metadata } from "next";
import { Suspense } from "react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { localizedPath } from "@/i18n/config";
import { categories, genres, productionStages } from "@/content/services";
import { getServices } from "@/lib/server/content";
import { Container, PageHeader, Section } from "@/components/ui";
import { BookingWizard, type WizardService } from "@/components/booking/BookingWizard";
import { priceLabel } from "@/components/ui/PriceTag";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "booking", title: dict.meta.bookingTitle, description: dict.meta.bookingDescription });
}

export default async function BookingPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const wizardServices: WizardService[] = (await getServices()).map((s) => ({
    id: s.id,
    title: s.title[locale],
    group: categories.find((c) => c.id === s.categoryId)!.title[locale],
    mode: s.bookingMode,
    price: priceLabel(s.price, dict, locale),
    fullProduction: s.categoryId === "fullProduction",
  }));

  return (
    <>
      <PageHeader title={dict.booking.title} subtitle={dict.booking.subtitle} />
      <Section className="pt-10">
        <Container>
          {/* useSearchParams (?service=) is request-time data → Suspense boundary */}
          <Suspense fallback={<div className="card h-[28rem] animate-pulse" />}>
            <BookingWizard
              nextText={dict.home.steps[1].text}
              priceNote={dict.common.priceDisclaimer}
              locale={locale}
              t={dict.booking}
              services={wizardServices}
              stages={productionStages.map((s) => s.title[locale])}
              genres={genres[locale]}
              privacyHref={localizedPath(locale, "privacy")}
            />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
