import type { Metadata } from "next";
import Image from "next/image";
import { nb } from "@/lib/typography";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getEquipment, getStudioPhotos } from "@/lib/server/content";
import { EquipmentCards } from "@/components/sections/EquipmentCards";
import { Container, Section, sectionTitle } from "@/components/ui";
import { FinalCta, Steps } from "@/components/sections/Blocks";
import { PhotoHero } from "@/components/sections/PhotoHero";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return pageMetadata({ locale, route: "about", title: dict.meta.aboutTitle, description: dict.meta.aboutDescription });
}

export default async function AboutPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const [studioPhotos, equipment] = await Promise.all([getStudioPhotos(), getEquipment()]);
  return (
    <>
      <PhotoHero image="/images/scenes/fullProduction.jpg" alt={dict.home.aboutImageAlt} title={dict.about.title} text={dict.about.subtitle} />

      <Section>
        <Container className="grid gap-6 lg:grid-cols-[2fr_3fr] lg:gap-12">
          <h2 className={sectionTitle}>{dict.about.approachTitle}</h2>
          <p className="font-display text-[1.75rem] leading-[1.35] text-pretty md:text-4xl md:leading-[1.35]">{nb(dict.about.approachText)}</p>
        </Container>
      </Section>

      {/* Real photos only; the section is hidden until the owner uploads some. */}
      {studioPhotos.length > 0 && (
        <Section>
          <Container>
            <h2 className={`mb-8 ${sectionTitle}`}>{dict.about.galleryTitle}</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {studioPhotos.map((p, i) => (
                <figure key={p.id} className={i === 0 ? "relative col-span-2 row-span-2 aspect-square overflow-hidden rounded-sm" : "relative aspect-square overflow-hidden rounded-sm"}>
                  <Image src={p.url} alt={p.alt[locale] || p.alt.ru || ""} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
                </figure>
              ))}
            </div>
          </Container>
        </Section>
      )}

      <Steps dict={dict} />

      {/* Only equipment the owner listed — no invented models. Hidden while empty. */}
      {equipment.length > 0 && (
        <Section>
          <Container>
            <h2 className={`mb-8 ${sectionTitle}`}>{dict.about.equipmentTitle}</h2>
            <EquipmentCards groups={equipment} locale={locale} />
          </Container>
        </Section>
      )}

      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
