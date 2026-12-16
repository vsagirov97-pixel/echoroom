import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "../globals.css";
import { locales, localizedPath } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { siteSettings } from "@/content/site";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MobileCtaBar } from "@/components/site/MobileCtaBar";
import { CookieConsent } from "@/components/site/CookieConsent";
import { SinglePlayback } from "@/components/audio/SinglePlayback";

const inter = Inter({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-manrope", display: "swap" });

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    metadataBase: new URL(siteSettings.siteUrl),
    title: { default: `${dict.meta.homeTitle} | ${siteSettings.siteName}`, template: `%s | ${siteSettings.siteName}` },
    description: dict.meta.homeDescription,
    applicationName: siteSettings.siteName,
    openGraph: { siteName: siteSettings.siteName, type: "website" },
  };
}

export const viewport: Viewport = {
  themeColor: "#0a0a0c",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  return (
    <html lang={locale} className={`${inter.variable} ${manrope.variable}`}>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-fg focus:px-4 focus:py-2 focus:text-canvas"
        >
          {dict.nav.skipToContent}
        </a>
        <Header locale={locale} siteName={siteSettings.siteName} labels={dict.nav} />
        <main id="main">{children}</main>
        <Footer locale={locale} dict={dict} />
        <MobileCtaBar locale={locale} label={dict.nav.book} />
        <CookieConsent labels={{ ...dict.cookies, policy: dict.footer.cookies }} policyHref={localizedPath(locale, "cookies")} />
        <SinglePlayback />
      </body>
    </html>
  );
}
