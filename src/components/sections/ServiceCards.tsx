import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { categorySlug, localizedPath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ServiceCategory, ServiceItem } from "@/content/types";
import { getCategory } from "@/content/services";
import { CategoryIcon } from "@/components/ui/Icon";
import { nb } from "@/lib/typography";
import { PriceTag } from "@/components/ui/PriceTag";

export function CategoryCard({ category, locale, dict, minPrice }: { category: ServiceCategory; locale: Locale; dict: Dictionary; minPrice?: ServiceItem["price"] }) {
  return (
    <Link
      href={localizedPath(locale, "services", { slug: categorySlug(category.id, locale) })}
      className="card group relative flex h-full flex-col overflow-hidden p-6 sm:last:col-span-2 lg:last:col-span-3 transition-colors hover:border-line-strong hover:bg-surface md:p-7"
    >
      <div className="mb-6 flex items-start justify-between">
        <span className="inline-flex size-12 items-center justify-center rounded-full border border-line text-accent-ink">
          <CategoryIcon name={category.icon} className="size-5" />
        </span>
        <ArrowUpRight className="size-5 text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
      </div>
      <h3 className="text-3xl">{category.title[locale]}</h3>
      <p className="mt-2 flex-1 text-sm text-pretty text-muted">{nb(category.tagline[locale])}</p>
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
      <div className="mb-5 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-accent-ink">
        <CategoryIcon name={category.icon} className="size-4" />
        {category.title[locale]}
      </div>
      <h3 className="text-2xl">{service.title[locale]}</h3>
      <p className="mt-2 flex-1 text-sm text-muted">{service.description[locale]}</p>
      <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
        <PriceTag price={service.price} dict={dict} locale={locale} />
        <ArrowUpRight className="size-5 text-subtle group-hover:text-fg" aria-hidden />
      </div>
    </Link>
  );
}
