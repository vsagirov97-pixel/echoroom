import Link from "next/link";
import { localizedPath, categorySlug, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { categories } from "@/content/services";
import { getSettings } from "@/lib/server/content";
import { GA_ID } from "@/lib/ga";
import { Logo } from "./Logo";
import { ContactLinks } from "./ContactLinks";
import { CookieSettingsButton } from "./CookieConsent";

export async function Footer({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const { siteName } = await getSettings();
  return (
    <footer className="inverse pb-24 sm:pb-0">
      <div className="container-page"><div className="grid grid-cols-2 gap-x-6 gap-y-10 footer-grid py-12 md:grid-cols-3 md:gap-x-8 md:py-14 lg:grid-cols-[1.4fr_0.8fr_1fr_1.2fr] lg:gap-8">
        <div className="col-span-2 max-w-sm md:col-span-3 lg:col-span-1">
          <Logo name={siteName} className="font-display text-5xl leading-none tracking-tight" />
          <p className="mt-4 text-base text-muted">{dict.footer.tagline}</p>
          <ContactLinks className="mt-6" compact />
        </div>

        <FooterCol title={dict.footer.navTitle}>
          {(["services", "pricing", "portfolio", "about", "contact", "booking"] as const).map((r) => (
            <FooterLink key={r} href={localizedPath(locale, r)}>
              {r === "booking" ? dict.nav.book : dict.nav[r]}
            </FooterLink>
          ))}
        </FooterCol>

        <FooterCol title={dict.footer.servicesTitle}>
          {categories.map((c) => (
            <FooterLink key={c.id} href={localizedPath(locale, "services", { slug: categorySlug(c.id, locale) })}>
              {c.title[locale]}
            </FooterLink>
          ))}
        </FooterCol>

        <FooterCol title={dict.footer.legalTitle} className="col-span-2 md:col-span-1">
          <FooterLink href={localizedPath(locale, "privacy")}>{dict.footer.privacy}</FooterLink>
          <FooterLink href={localizedPath(locale, "dataRequest")}>{dict.dataRequest.privacyLink}</FooterLink>
          <FooterLink href={localizedPath(locale, "cookies")}>{dict.footer.cookies}</FooterLink>
          {/* Without analytics there are only necessary cookies — nothing to choose. */}
          {GA_ID && (
            <li>
              <CookieSettingsButton label={dict.footer.cookieSettings} />
            </li>
          )}
        </FooterCol>
      </div></div>
      <div className="border-t border-line">
        <p className="container-page py-6 text-sm text-subtle">
          © {siteName}. {dict.footer.rights}
        </p>
      </div>
    </footer>
  );
}

function FooterCol({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <h2 className="mb-4 font-sans text-lg font-semibold">{title}</h2>
      <ul className="flex flex-col gap-2.5">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-base text-muted transition-colors hover:text-fg">
        {children}
      </Link>
    </li>
  );
}
