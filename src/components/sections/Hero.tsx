import { ArrowRight, Headphones } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { localizedPath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

/**
 * Hero. Until the owner uploads a real studio photo, the background is an abstract
 * gradient + animated waveform (no stock photo pretending to be the studio).
 * Pass `imageUrl` once a photo exists.
 */
export function Hero({ dict, locale, imageUrl }: { dict: Dictionary; locale: Locale; imageUrl?: string }) {
  const bars = Array.from({ length: 64 }, (_, i) => {
    const x = i / 63;
    const env = Math.sin(Math.PI * x) ** 1.4;
    const h = 0.18 + env * (0.55 + 0.27 * Math.sin(i * 1.7) * Math.cos(i * 0.6));
    return Math.max(0.08, Math.min(1, h));
  });

  return (
    <section className="relative isolate flex min-h-[100svh] items-center overflow-hidden pt-24 pb-20">
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="absolute inset-0 -z-20 size-full object-cover opacity-40" fetchPriority="high" />
      ) : null}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_70%_20%,rgb(139_92_246/0.28),transparent_60%),radial-gradient(ellipse_60%_50%_at_10%_80%,rgb(59_130_246/0.18),transparent_60%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_60%,var(--color-canvas))]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(var(--color-fg)_1px,transparent_1px),linear-gradient(90deg,var(--color-fg)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div className="absolute inset-x-0 bottom-[6%] mx-auto flex h-28 max-w-6xl items-center justify-between gap-[3px] px-6 opacity-35 [mask-image:linear-gradient(to_right,transparent,black_30%,black_85%,transparent)] md:h-40 lg:bottom-[18%] lg:h-72 lg:opacity-50 lg:[mask-image:linear-gradient(to_right,transparent_35%,black_65%,transparent)]">
          {bars.map((h, i) => (
            <span
              key={i}
              className="wave-bar w-full max-w-2 rounded-full bg-gradient-to-t from-violet/70 to-blue/70"
              style={{ height: `${h * 100}%`, animationDelay: `${(i % 16) * -0.1}s`, animationDuration: `${1.4 + (i % 5) * 0.2}s` }}
            />
          ))}
        </div>
      </div>

      <div className="container-page">
        <div className="max-w-3xl animate-fade-up">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line-strong bg-white/[0.03] px-4 py-1.5 text-sm text-muted backdrop-blur">
            <Headphones className="size-4 text-violet-soft" aria-hidden />
            {dict.hero.eyebrow}
          </p>
          <h1 className="text-5xl leading-[1.02] font-semibold sm:text-6xl md:text-7xl lg:text-8xl">
            <span className="text-gradient">{dict.hero.title}</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted md:text-xl">{dict.hero.subtitle}</p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={localizedPath(locale, "booking")} size="lg" data-analytics="cta_booking_hero">
              {dict.hero.primary}
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href={localizedPath(locale, "portfolio")} size="lg" variant="secondary">
              {dict.hero.secondary}
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
