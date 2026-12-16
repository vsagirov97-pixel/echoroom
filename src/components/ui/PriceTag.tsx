import clsx from "clsx";
import type { Price } from "@/content/types";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export function formatEuro(cents: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "en" ? "en-IE" : locale === "lv" ? "lv-LV" : "ru-RU", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function priceLabel(price: Price, dict: Dictionary, locale: Locale) {
  if (price.type === "individual" || price.amount == null) return dict.common.individual;
  const unit =
    price.unit === "hour" ? dict.common.perHour : price.unit === "track" ? dict.common.perTrack : price.unit === "project" ? dict.common.perProject : "";
  const prefix = price.type === "from" ? `${dict.common.from} ` : "";
  return `${prefix}${formatEuro(price.amount, locale)} ${unit}`.trim();
}

export function PriceTag({ price, dict, locale, size = "md" }: { price: Price; dict: Dictionary; locale: Locale; size?: "md" | "lg" }) {
  const individual = price.type === "individual" || price.amount == null;
  if (individual) {
    return <span className={clsx("font-medium text-muted", size === "lg" ? "text-lg" : "text-sm")}>{dict.common.individual}</span>;
  }
  const unit =
    price.unit === "hour" ? dict.common.perHour : price.unit === "track" ? dict.common.perTrack : price.unit === "project" ? dict.common.perProject : "";
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      {price.type === "from" && <span className="text-sm text-muted">{dict.common.from}</span>}
      <span className={clsx("font-display font-semibold text-fg", size === "lg" ? "text-3xl" : "text-xl")}>
        {formatEuro(price.amount!, locale)}
      </span>
      {unit && <span className="text-sm text-muted">{unit}</span>}
    </span>
  );
}
