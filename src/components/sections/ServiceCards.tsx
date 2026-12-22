import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { categorySlug, localizedPath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ServiceCategory, ServiceItem } from "@/content/types";
import { getCategory } from "@/content/services";
import { CategoryIcon } from "@/components/ui/Icon";
import { nb } from "@/lib/typography";
import { PriceTag } from "@/components/ui/PriceTag";

export function CategoryCard({ category, locale, dict, minPrice, wide }: { category: ServiceCategory; locale: Locale; dict: Dictionary; minPrice?: ServiceItem["price"]; wide?: boolean }) {
  // The last card fills its row: on one line instead of a tall, mostly empty box.
  if (wide) {
    return (
      <Link
        href={localizedPath(locale, "services", { slug: categorySlug(category.id, locale) })}
        className="group flex flex-col gap-6 rounded-lg bg-surface p-6 transition-colors hover:bg-surface-hover sm:col-span-2 sm:flex-row sm:items-center md:p-7 lg:col-span-3 lg:gap-8 lg:p-10"
      >
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-line-strong text-accent-ink">
          <CategoryIcon name={category.icon} className="size-5" />
        </span>
        <div className="flex-1">
          <h3 className="text-3xl lg:text-4xl">{category.title[locale]}</h3>
          <p className="mt-2 text-base text-pretty text-muted lg:text-lg">{nb(category.tagline[locale])}</p>
        </div>
        <span className="flex items-center justify-between gap-6">
          {minPrice && <PriceTag price={minPrice} dict={dict} locale={locale} />}
          <ArrowUpRight className="size-5 text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg lg:size-6" aria-hidden />
        </span>
      </Link>
    );
  }
  return (
    <Link
      href={localizedPath(locale, "services", { slug: categorySlug(category.id, locale) })}
      className="card group relative flex h-full flex-col overflow-hidden p-6 transition-colors hover:border-line-strong hover:bg-surface md:p-7"
    >
      <div className="mb-6 flex items-start justify-between">
        <span className="inline-flex size-12 items-center justify-center rounded-full border border-line text-accent-ink">
          <CategoryIcon name={category.icon} className="size-5" />
        </span>
        <ArrowUpRight className="size-5 text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
      </div>
      <h3 className="text-3xl">{category.title[locale]}</h3>
      <p className="mt-2 flex-1 text-base text-pretty text-muted">{nb(category.tagline[locale])}</p>
      {minPrice && (
        <div className="mt-6 border-t border-line pt-4">
          <PriceTag price={minPrice} dict={dict} locale={locale} />
        </div>
      )}
    </Link>
  );
}

export function ServicePreviewCard({ service, locale, dict }: { service: ServiceItem; locale: Locale; dict: Dictionary }) {
  const category = getCategory(service.categoryId)!;
  return (
    <Link
      href={localizedPath(locale, "services", { slug: categorySlug(service.categoryId, locale), hash: service.id })}
      className="card group flex h-full flex-col p-6 transition-colors hover:border-line-strong hover:bg-surface"
    >
      <div className="mb-5 flex items-center gap-2 text-sm font-medium text-accent-ink">
        <CategoryIcon name={category.icon} className="size-4" />
        {category.title[locale]}
      </div>
      <h3 className="text-2xl">{service.title[locale]}</h3>
      <p className="mt-2 flex-1 text-base text-muted">{service.description[locale]}</p>
      <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
        <PriceTag price={service.price} dict={dict} locale={locale} />
        <ArrowUpRight className="size-5 text-subtle group-hover:text-fg" aria-hidden />
      </div>
    </Link>
  );
}
