"use client";

import { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import clsx from "clsx";
import { ButtonLink } from "@/components/ui";
import type { Locale } from "@/i18n/config";

export type EstimatorLine = { id: string; title: string; amount: number };

const words = {
  ru: { title: "Прикиньте стоимость", hours: "Запись в студии", hour: "ч", less: "Меньше часов", more: "Больше часов", total: "Ориентир для одной песни", from: "от", none: "Выберите, что нужно", perHour: "/ час", perTrack: "/ трек" },
  lv: { title: "Aprēķiniet izmaksas", hours: "Ieraksts studijā", hour: "h", less: "Mazāk stundu", more: "Vairāk stundu", total: "Aptuvenā cena vienai dziesmai", from: "no", none: "Izvēlieties, kas vajadzīgs", perHour: "/ stundā", perTrack: "/ dziesma" },
  en: { title: "Estimate your cost", hours: "Studio recording", hour: "h", less: "Fewer hours", more: "More hours", total: "Guide price for one song", from: "from", none: "Choose what you need", perHour: "/ hour", perTrack: "/ track" },
} as const;

/** Adds up the studio's own starting prices. It never invents a number: every line comes from the price list. */
export function Estimator({ locale, hourly, lines, note, cta, href, initial }: { locale: Locale; hourly: EstimatorLine; lines: EstimatorLine[]; note: string; cta: string; href: string; initial: string[] }) {
  const t = words[locale];
  const [hours, setHours] = useState(2);
  const [picked, setPicked] = useState<string[]>(initial);
  const euro = (cents: number) => new Intl.NumberFormat(locale === "en" ? "en-IE" : locale === "lv" ? "lv-LV" : "ru-RU", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
  const chosen = lines.filter((l) => picked.includes(l.id));
  const total = hours * hourly.amount + chosen.reduce((s, l) => s + l.amount, 0);
  const step = "inline-flex size-11 items-center justify-center rounded-full border border-line-strong transition-colors hover:border-fg disabled:opacity-35";

  return (
    <div className="grid overflow-hidden rounded-sm lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col bg-surface p-6 md:p-10 lg:p-12">
        <h2 className="text-[2rem] md:text-[2.75rem] xl:text-[3.25rem]">{t.title}</h2>
        <div className="mt-7 flex flex-1 flex-col divide-y divide-line-strong/50 border-t border-line-strong/50">
          <div className="flex min-h-20 flex-1 items-center justify-between gap-4 py-4">
            <span>
              <span className="block text-xl font-semibold">{t.hours}</span>
              <span className="mt-0.5 block text-base text-muted">{t.from} {euro(hourly.amount)} {t.perHour}</span>
            </span>
            <span className="flex items-center gap-3">
              <button type="button" className={step} aria-label={t.less} disabled={hours === 0} onClick={() => setHours(hours - 1)}><Minus className="size-4" aria-hidden /></button>
              <output className="w-14 text-center font-display text-3xl tabular-nums">{hours} {t.hour}</output>
              <button type="button" className={step} aria-label={t.more} disabled={hours === 6} onClick={() => setHours(hours + 1)}><Plus className="size-4" aria-hidden /></button>
            </span>
          </div>
          {lines.map((l) => {
            const on = picked.includes(l.id);
            return (
              <label key={l.id} className="flex min-h-20 flex-1 cursor-pointer items-center justify-between gap-4 py-4">
                <span>
                  <span className="block text-xl font-semibold">{l.title}</span>
                  <span className="mt-0.5 block text-base text-muted">{t.from} {euro(l.amount)} {t.perTrack}</span>
                </span>
                <input type="checkbox" checked={on} onChange={() => setPicked(on ? picked.filter((x) => x !== l.id) : [...picked, l.id])} className="peer sr-only" />
                <span aria-hidden className={clsx("inline-flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent", on ? "border-accent bg-accent text-white" : "border-line-strong")}>
                  {on && <Check className="size-5" />}
                </span>
              </label>
            );
          })}
        </div>
      </div>
      <div className="inverse flex flex-col p-6 md:p-10 lg:p-12">
        <p className="text-lg text-muted">{t.total}</p>
        <p className="mt-3 font-display text-7xl leading-none tabular-nums lg:text-8xl" aria-live="polite">
          {total > 0 && <span className="mr-3 font-sans text-2xl text-muted">{t.from}</span>}
          {euro(total)}
        </p>
        <dl className="mt-8 divide-y divide-line border-t border-line text-base">
          {hours > 0 && <Row k={`${t.hours}, ${hours} ${t.hour}`} v={euro(hours * hourly.amount)} />}
          {chosen.map((l) => <Row key={l.id} k={l.title} v={euro(l.amount)} />)}
          {total === 0 && <p className="py-3 text-muted">{t.none}</p>}
        </dl>
        <div className="mt-auto pt-8">
          <ButtonLink href={href} size="lg" className="w-full">{cta}</ButtonLink>
          <p className="mt-4 text-base text-pretty text-muted">{note}</p>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-muted">{k}</dt>
      <dd className="font-semibold tabular-nums">{v}</dd>
    </div>
  );
}
