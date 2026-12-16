import type { Metadata } from "next";
import Image from "next/image";
import { Camera, Cpu } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { equipment, studioPhotos } from "@/content/site";
import { Container, EmptyState, PageHeader, Section } from "@/components/ui";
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
  return (
    <>
      <PageHeader title={dict.about.title} subtitle={dict.about.subtitle} />

      <Section>
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <h2 className="text-3xl font-semibold md:text-4xl">{dict.about.approachTitle}</h2>
          <p className="text-lg text-muted md:text-xl">{dict.about.approachText}</p>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container>
          <h2 className="mb-8 text-3xl font-semibold md:text-4xl">{dict.about.galleryTitle}</h2>
          {studioPhotos.length ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {studioPhotos.map((p, i) => (
                <div key={p.src} className={i === 0 ? "relative col-span-2 row-span-2 aspect-square overflow-hidden rounded-2xl" : "relative aspect-square overflow-hidden rounded-2xl"}>
                  <Image src={p.src} alt={p.alt[locale]} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {dict.about.galleryLabels.map((label) => (
                <div key={label} className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-elevated text-subtle">
                  <Camera className="size-6" aria-hidden />
                  <span className="text-sm">{label}</span>
                </div>
              ))}
              <p className="col-span-full text-sm text-muted">{dict.about.galleryEmpty}</p>
            </div>
          )}
        </Container>
      </Section>

      <Steps dict={dict} />

      <Section className="pt-0">
        <Container>
          <h2 className="mb-8 text-3xl font-semibold md:text-4xl">{dict.about.equipmentTitle}</h2>
          {equipment.length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {equipment.map((g) => (
                <div key={g.group} className="card p-6">
                  <h3 className="mb-3 font-semibold">{g.group}</h3>
                  <ul className="flex flex-col gap-1.5 text-sm text-muted">
                    {g.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Cpu className="size-7" />} text={dict.about.equipmentEmpty} />
          )}
        </Container>
      </Section>

      <FinalCta dict={dict} locale={locale} />
    </>
  );
}
