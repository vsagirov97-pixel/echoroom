import type { Metadata } from "next";
import Image from "next/image";
import { VocalShape } from "@/components/sections/VocalShape";
import { nb } from "@/lib/typography";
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
  const tracks = await getPortfolio();
  return (
    <>
      <PageHeader title={dict.portfolio.title} subtitle={dict.portfolio.subtitle} />
      {tracks.length === 0 && (
        <>
          <VocalShape labels={{ ...dict.home.shape, before: dict.player.before, after: dict.player.after }} />
          <Section>
            <Container>
              <div className="relative isolate flex min-h-96 flex-col justify-end overflow-hidden rounded-sm bg-fg p-6 text-canvas md:justify-center md:p-12 lg:p-16">
                <Image src="/images/scenes/repertoire.jpg" alt="" fill sizes="100vw" className="-z-10 object-cover object-[75%_50%]" />
                <div className="absolute inset-0 -z-10 bg-linear-to-t from-fg to-transparent md:bg-linear-to-r md:via-fg/70 md:via-40% md:to-75%" />
                <p className="max-w-xl font-display text-[1.75rem] leading-tight text-balance md:text-[2.75rem]">{nb(dict.portfolio.empty)}</p>
              </div>
            </Container>
          </Section>
        </>
      )}
      {tracks.length > 0 && <Section>
        <Container>
          <PortfolioGrid
            tracks={tracks}
            categoryLabels={dict.portfolio.categories}
            playerLabels={dict.player}
            emptyText={dict.portfolio.empty}
            moreText={dict.portfolio.more}
          />
        </Container>
      </Section>}
      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
