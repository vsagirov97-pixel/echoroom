import type { Metadata } from "next";
import { Suspense } from "react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { Container, PageHeader, Section } from "@/components/ui";
import { DataRequestForm } from "@/components/privacy/DataRequestForm";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "dataRequest", title: dict.dataRequest.title, noindex: true });
}

export default async function DataRequestPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <>
      <PageHeader title={dict.dataRequest.title} subtitle={dict.dataRequest.subtitle} />
      <Section>
        <Container>
          <div className="max-w-3xl">
          {/* ?token= (from the email) is request-time data → Suspense */}
          <Suspense fallback={<div className="h-64" />}>
            <DataRequestForm t={dict.dataRequest} locale={locale} />
          </Suspense>
          </div>
        </Container>
      </Section>
    </>
  );
}
