import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { ArrowUpRight } from "lucide-react";
import { categorySlug, localizedPath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Price, ServiceCategory } from "@/content/types";
import { priceLabel } from "@/components/ui/PriceTag";
import { nb } from "@/lib/typography";
import { scenes } from "@/content/scenes";

/** A direction as a picture with its name, what it is and the starting price. */
export function ServiceTile({ category, price, dict, locale, className, heading: H = "h2" }: { category: ServiceCategory; price: Price; dict: Dictionary; locale: Locale; className?: string; heading?: "h2" | "h3" }) {
  return (
    <Link
      href={localizedPath(locale, "services", { slug: categorySlug(category.id, locale) })}
      className={clsx("group relative isolate flex min-h-80 flex-col justify-end overflow-hidden rounded-sm bg-fg p-6 text-canvas lg:min-h-[25rem] lg:p-8", className)}
    >
      <span className="absolute inset-x-0 top-0 bottom-[24%] -z-10 overflow-hidden">
        <Image src={scenes[category.id]} alt="" fill sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover object-[80%_35%] transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none" />
        <span className="absolute inset-0 bg-linear-to-t from-fg to-transparent to-55%" />
        <span className="absolute inset-0 bg-linear-to-bl from-fg/60 to-transparent to-25%" />
      </span>
      <ArrowUpRight className="absolute top-6 right-6 size-6 text-canvas/80 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 lg:top-8 lg:right-8" aria-hidden />
      <H className="text-[1.75rem] text-balance lg:text-[2.125rem]">{category.title[locale]}</H>
      <span className="mt-2 text-base text-pretty text-canvas/80">{nb(category.tagline[locale])}</span>
      <span className="mt-4 text-lg font-semibold text-accent-soft">{priceLabel(price, dict, locale)}</span>
    </Link>
  );
}
