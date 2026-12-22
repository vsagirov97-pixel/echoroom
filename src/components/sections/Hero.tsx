import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { ButtonLink } from "@/components/ui";
import { localizedPath, type Locale } from "@/i18n/config";
import { nb } from "@/lib/typography";
import type { Dictionary } from "@/i18n/dictionaries";

/**
 * Editorial hero: an oversized serif headline set against an offset photo frame.
 * Until the owner uploads a real studio photo the frame shows a neutral gradient,
 * never a stock photo that pretends to be the studio. Pass `imageUrl` once one exists.
 */
export function Hero({ dict, locale, imageUrl, imageAlt }: { dict: Dictionary; locale: Locale; imageUrl?: string; imageAlt?: string }) {
  return (
    <section className="container-page relative pt-24 pb-14 md:pt-28 md:pb-20">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5 kicker text-subtle md:mb-10">
        <span>{dict.hero.eyebrow}</span>
        <span className="hidden sm:inline">{dict.hero.location}</span>
        <span>{dict.hero.languages}</span>
      </div>

      <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-10">
        <div className="animate-fade-up lg:col-span-7">
          <h1 className="text-[3.2rem] max-[359px]:text-[2.75rem] leading-[0.95] sm:text-7xl lg:text-[clamp(4rem,10vh,6.25rem)]">
            {nb(dict.hero.titleLead)} <em className="not-italic text-accent">{dict.hero.titleAccent}</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted md:text-xl">{nb(dict.hero.subtitle)}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={localizedPath(locale, "booking")} size="lg" data-analytics="cta_booking_hero">
              {dict.hero.primary}
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href={localizedPath(locale, "booking", { query: { service: "full-production" } })} size="lg" variant="secondary">
              {dict.common.discussProject}
            </ButtonLink>
          </div>
        </div>

        <div className="relative lg:col-span-5">
          <div className="relative aspect-[4/3] overflow-hidden rounded-sm photo-placeholder lg:aspect-auto lg:h-[min(62vh,34rem)]">
            {imageUrl && <Image src={imageUrl} alt={imageAlt ?? ""} fill preload fetchPriority="high" sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />}
          </div>
          <div aria-hidden className="absolute -bottom-8 left-0 hidden aspect-[5/4] w-44 overflow-hidden rounded-sm border-8 border-canvas photo-placeholder md:block lg:-left-24">
            <Image src="/images/studio-console.jpg" alt="" fill sizes="176px" className="object-cover" />
          </div>
        </div>
      </div>
    </section>
  );
}
