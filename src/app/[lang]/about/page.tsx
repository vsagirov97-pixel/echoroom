import type { Metadata } from "next";
import Image from "next/image";
import { nb } from "@/lib/typography";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getEquipment, getStudioPhotos } from "@/lib/server/content";
import { EquipmentCards } from "@/components/sections/EquipmentCards";
import { Container, PageHeader, Section, sectionTitle } from "@/components/ui";
import { FinalCta, Steps } from "@/components/sections/Blocks";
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
      <PageHeader title={dict.about.title} subtitle={dict.about.subtitle} />

      <Section>
        <Container className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <h2 className={sectionTitle}>{dict.about.approachTitle}</h2>
            <p className="mt-5 max-w-xl text-lg text-pretty text-muted md:text-xl">{nb(dict.about.approachText)}</p>
          </div>
          {/* The same picture as on the home page, until the owner's own photos fill the gallery below. */}
          {studioPhotos.length === 0 && (
            <div className="relative aspect-[3/2] overflow-hidden rounded-sm photo-placeholder">
              <Image src="/images/studio-control-room.jpg" alt={dict.home.aboutImageAlt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </div>
          )}
        </Container>
      </Section>

      {/* Real photos only; the section is hidden until the owner uploads some. */}
      {studioPhotos.length > 0 && (
        <Section className="pt-0">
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
        <Section className="pt-0">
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
