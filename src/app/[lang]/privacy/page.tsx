import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { privacyPolicy } from "@/content/legal";
import { LegalPage } from "@/components/sections/LegalPage";
import { pageMetadata } from "@/lib/seo";
import { localizedPath } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  // Draft until reviewed by a lawyer → keep out of search results.
  return pageMetadata({ locale, route: "privacy", title: dict.meta.privacyTitle, noindex: true });
}

export default async function Page() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <LegalPage
      title={dict.meta.privacyTitle}
      sections={privacyPolicy[locale]}
      dict={dict}
      cta={{ href: localizedPath(locale, "dataRequest"), label: dict.dataRequest.privacyLink }}
    />
  );
}
