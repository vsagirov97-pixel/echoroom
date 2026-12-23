import type { Price, ServiceItem } from "@/content/types";

/** Lowest numeric price in a category, or "individual" when none is priced. */
export function minPrice(services: ServiceItem[], categoryId: string): Price {
  const priced = services.filter((s) => s.categoryId === categoryId).filter((s) => s.price.amount != null);
  if (!priced.length) return { type: "individual", draft: true };
  return priced.reduce((a, b) => (a.price.amount! <= b.price.amount! ? a : b)).price;
}
