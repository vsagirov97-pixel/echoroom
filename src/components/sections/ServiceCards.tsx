import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { categorySlug, localizedPath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ServiceCategory, ServiceItem } from "@/content/types";
import { getCategory } from "@/content/services";
import { CategoryIcon } from "@/components/ui/Icon";
import { PriceTag } from "@/components/ui/PriceTag";

export function CategoryCard({ category, locale, dict, minPrice }: { category: ServiceCategory; locale: Locale; dict: Dictionary; minPrice?: ServiceItem["price"] }) {
  return (
    <Link
      href={localizedPath(locale, "services", { slug: categorySlug(category.id, locale) })}
      className="card group relative flex h-full flex-col overflow-hidden p-6 transition-colors hover:border-line-strong hover:bg-surface md:p-7"
    >
      <div aria-hidden className="absolute -top-16 -right-16 size-40 rounded-full bg-violet/10 opacity-0 blur-2xl transition-opacity group-hover:opacity-100" />
      <div className="mb-6 flex items-start justify-between">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl border border-line bg-surface text-violet-soft">
          <CategoryIcon name={category.icon} className="size-5" />
        </span>
        <ArrowUpRight className="size-5 text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
      </div>
      <h3 className="text-xl font-semibold">{category.title[locale]}</h3>
      <p className="mt-2 flex-1 text-sm text-muted">{category.tagline[locale]}</p>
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
      <div className="mb-5 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-violet-soft">
        <CategoryIcon name={category.icon} className="size-4" />
        {category.title[locale]}
      </div>
      <h3 className="text-lg font-semibold">{service.title[locale]}</h3>
      <p className="mt-2 flex-1 text-sm text-muted">{service.description[locale]}</p>
      <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
        <PriceTag price={service.price} dict={dict} locale={locale} />
        <ArrowUpRight className="size-5 text-subtle group-hover:text-fg" aria-hidden />
      </div>
    </Link>
  );
}
