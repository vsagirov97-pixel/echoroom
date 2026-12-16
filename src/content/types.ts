import type { Locale } from "@/i18n/config";

/** Localized text: one value per supported locale. Mirrors the `Json` LocalizedText column planned for the DB. */
export type L = Record<Locale, string>;

export type PriceType = "fixed" | "from" | "individual";
export type PriceUnit = "hour" | "project" | "track";
export type BookingMode = "calendar" | "order" | "project";

export type Price = {
  type: PriceType;
  /** In euro cents. Absent for `individual`. */
  amount?: number;
  unit?: PriceUnit;
  /** True until the owner confirms the price in the admin panel. */
  draft: boolean;
};

export type ServiceItem = {
  id: string;
  categoryId: CategoryId;
  title: L;
  description: L;
  includes: L[];
  duration: L;
  price: Price;
  bookingMode: BookingMode;
  popular?: boolean;
};

export type CategoryId =
  | "vocal"
  | "mixing"
  | "repertoire"
  | "composition"
  | "arrangement"
  | "lyrics"
  | "fullProduction";

export type ServiceCategory = {
  id: CategoryId;
  icon: "mic" | "sliders" | "listMusic" | "music" | "layers" | "penLine" | "sparkles";
  title: L;
  tagline: L;
  intro: L;
  /** Optional callout shown on the category page. */
  note?: L;
  bookingMode: BookingMode;
};

export type PortfolioCategory = "vocal" | "mixing" | "processing" | "arrangement" | "fullCycle" | "music";

export type PortfolioTrack = {
  id: string;
  title: string;
  artist?: string;
  category: PortfolioCategory;
  coverUrl?: string;
  audioUrl: string;
  /** Optional "before" version for A/B comparison. */
  compareAudioUrl?: string;
  description?: L;
};
