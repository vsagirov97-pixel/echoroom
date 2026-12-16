import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { cookiePolicy } from "@/content/legal";
import { LegalPage } from "@/components/sections/LegalPage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  // Draft until reviewed by a lawyer → keep out of search results.
  return pageMetadata({ locale, route: "cookies", title: dict.meta.cookiesTitle, noindex: true });
}

export default async function Page() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return <LegalPage title={dict.meta.cookiesTitle} sections={cookiePolicy[locale]} dict={dict} />;
}
