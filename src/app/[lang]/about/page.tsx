import type { Metadata } from "next";
import Image from "next/image";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getEquipment, getStudioPhotos } from "@/lib/server/content";
import { Container, PageHeader, Section } from "@/components/ui";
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
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <h2 className="text-4xl md:text-6xl">{dict.about.approachTitle}</h2>
          <p className="text-lg text-muted md:text-xl">{dict.about.approachText}</p>
        </Container>
      </Section>

      {/* Real photos only; the section is hidden until the owner uploads some. */}
      {studioPhotos.length > 0 && (
        <Section className="pt-0">
          <Container>
            <h2 className="mb-8 text-4xl md:text-6xl">{dict.about.galleryTitle}</h2>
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
            <h2 className="mb-8 text-4xl md:text-6xl">{dict.about.equipmentTitle}</h2>
            <div className="grid gap-x-8 border-t border-line md:grid-cols-2 lg:grid-cols-3">
              {equipment.map((g) => (
                <div key={g.id} className="border-b border-line py-6">
                  <h3 className="mb-3 font-sans text-sm font-semibold uppercase tracking-wider text-subtle">{g.title[locale] || g.title.ru}</h3>
                  <ul className="flex flex-col gap-1.5">
                    {g.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Container>
        </Section>
      )}

      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
