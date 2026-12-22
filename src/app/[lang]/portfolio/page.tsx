import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getPortfolio } from "@/lib/server/content";
import { Container, PageHeader, Section } from "@/components/ui";
import { PortfolioGrid } from "@/components/sections/PortfolioGrid";
import { FinalCta } from "@/components/sections/Blocks";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "portfolio", title: dict.meta.portfolioTitle, description: dict.meta.portfolioDescription });
}

export default async function PortfolioPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <>
      <PageHeader title={dict.portfolio.title} subtitle={dict.portfolio.subtitle} />
      <Section>
        <Container>
          <PortfolioGrid
            tracks={await getPortfolio()}
            categoryLabels={dict.portfolio.categories}
            playerLabels={dict.player}
            emptyText={dict.portfolio.empty}
            moreText={dict.portfolio.more}
          />
        </Container>
      </Section>
      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
