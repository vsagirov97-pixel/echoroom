import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "../globals.css";
import { locales, localizedPath } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { siteSettings } from "@/content/site";
import { getSettings } from "@/lib/server/content";
import { Header, HeaderFallback } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MobileCtaBar } from "@/components/site/MobileCtaBar";
import { CookieConsent } from "@/components/site/CookieConsent";
import { Analytics } from "@/components/site/Analytics";
import { GA_ID } from "@/lib/ga";
import { SinglePlayback } from "@/components/audio/SinglePlayback";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  const { siteName } = await getSettings();
  return {
    metadataBase: new URL(siteSettings.siteUrl),
    title: { default: `${dict.meta.homeTitle} | ${siteName}`, template: `%s | ${siteName}` },
    description: dict.meta.homeDescription,
    applicationName: siteName,
    openGraph: { siteName, type: "website" },
  };
}

export const viewport: Viewport = {
  themeColor: "#f4eee4",
  colorScheme: "light",
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const { siteName } = await getSettings();

  return (
    <html lang={locale}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-fg focus:px-4 focus:py-2 focus:text-canvas"
        >
          {dict.nav.skipToContent}
        </a>
        {/* Header/CTA read the URL (active link, language switch): Suspense lets pages that are
            built without a known URL (e.g. on background regeneration) still prerender. */}
        <Suspense fallback={<HeaderFallback siteName={siteName} />}>
          <Header locale={locale} siteName={siteName} labels={dict.nav} />
        </Suspense>
        <main id="main" className="grow">{children}</main>
        <Footer locale={locale} dict={dict} />
        <Suspense fallback={null}>
          <MobileCtaBar locale={locale} label={dict.nav.book} />
        </Suspense>
        {/* The banner asks about analytics; without analytics only necessary cookies exist and no question is needed. */}
        {GA_ID && (
          <>
            <CookieConsent labels={{ ...dict.cookies, policy: dict.footer.cookies }} policyHref={localizedPath(locale, "cookies")} />
            <Suspense fallback={null}>
              <Analytics />
            </Suspense>
          </>
        )}
        <SinglePlayback />
      </body>
    </html>
  );
}
