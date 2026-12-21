import "server-only";
import { bundledEquipmentPhotos } from "@/content/equipment-seed";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";
import type { L, PortfolioCategory, PortfolioTrack, ServiceItem } from "@/content/types";
import type { SiteSettings } from "@/content/site";
import { siteSettings as defaults } from "@/content/site";

/**
 * Public content read from the database. Cached ("use cache") and tagged, so pages stay
 * static and fast; the admin panel calls updateTag(...) after a change and the next
 * visitor gets fresh content.
 */
/**
 * Docker images are built without a database (BUILD_WITHOUT_DB=1): then pages are prerendered from
 * the initial content in the code (the same data the seed puts into the database), and the container
 * refreshes every page from the database right after start (see docker/entrypoint.sh).
 * Outside that explicit build mode a database error is a real error.
 */
async function orBuildFallback<T>(read: () => Promise<T>, fallback: () => T | Promise<T>): Promise<T> {
  if (!process.env.BUILD_WITHOUT_DB) return read();
  try {
    return await read();
  } catch {
    return fallback();
  }
}

export const TAGS = { services: "services", settings: "settings", portfolio: "portfolio", faq: "faq", testimonials: "testimonials", about: "about" } as const;

type ServiceRow = Awaited<ReturnType<typeof db.service.findMany>>[number];

export function toServiceItem(r: ServiceRow): ServiceItem {
  return {
    id: r.id,
    categoryId: r.categoryId as ServiceItem["categoryId"],
    title: r.title as L,
    description: r.description as L,
    includes: r.includes as L[],
    duration: r.duration as L,
    price:
      r.priceType === "INDIVIDUAL"
        ? { type: "individual", draft: r.priceDraft }
        : {
            type: r.priceType === "FIXED" ? "fixed" : "from",
            amount: r.priceAmount ?? undefined,
            unit: r.priceUnit ? (r.priceUnit.toLowerCase() as "hour" | "project" | "track") : undefined,
            draft: r.priceDraft,
          },
    bookingMode: r.bookingMode === "CALENDAR" ? "calendar" : r.bookingMode === "ORDER" ? "order" : "project",
    popular: r.popular,
  };
}

/** Active services in display order. */
export async function getServices(): Promise<ServiceItem[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.services);
  return orBuildFallback(
    async () => (await db.service.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] })).map(toServiceItem),
    async () => (await import("@/content/services")).seedServices,
  );
}

export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.settings);
  const r = await orBuildFallback(() => db.siteSettings.findUnique({ where: { id: 1 } }), () => null);
  if (!r) return defaults;
  return {
    ...defaults,
    siteName: r.siteName || defaults.siteName,
    phone: r.phone,
    email: r.email,
    telegram: r.telegram,
    whatsapp: r.whatsapp,
    instagram: r.instagram,
    address: (r.address as L | null) ?? null,
    geo: r.geoLat != null && r.geoLng != null ? { lat: r.geoLat, lng: r.geoLng } : null,
    openingHours: (r.openingHours as L | null) ?? null,
  };
}

const categoryMap: Record<string, PortfolioCategory> = {
  VOCAL: "vocal", MIXING: "mixing", PROCESSING: "processing", ARRANGEMENT: "arrangement", FULL_CYCLE: "fullCycle", MUSIC: "music",
};

export const mediaUrl = (storageKey: string) => `/media/${storageKey}`;

/** Published works only — and only with the owner's confirmation of publishing rights. */
export async function getPortfolio(): Promise<PortfolioTrack[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.portfolio);
  const rows = await orBuildFallback(
    () =>
      db.portfolioItem.findMany({
        where: { isPublished: true, rightsConfirmed: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        include: { audio: true, compareAudio: true, cover: true },
      }),
    () => [],
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    artist: r.artist ?? undefined,
    category: categoryMap[r.category],
    audioUrl: mediaUrl(r.audio.storageKey),
    compareAudioUrl: r.compareAudio ? mediaUrl(r.compareAudio.storageKey) : undefined,
    coverUrl: r.cover ? mediaUrl(r.cover.storageKey) : undefined,
    description: (r.description as L | null) ?? undefined,
  }));
}

export function hasAnyContact(s: SiteSettings) {
  return Boolean(s.phone || s.email || s.telegram || s.whatsapp || s.instagram || s.address);
}

export type FaqEntry = { id: string; q: string; a: string };

/** Published FAQ in the visitor's language; items without a translation for it are skipped. */
export async function getFaq(locale: "ru" | "lv" | "en"): Promise<FaqEntry[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.faq);
  const rows: { id: string; question: unknown; answer: unknown }[] = await orBuildFallback<{ id: string; question: unknown; answer: unknown }[]>(
    () => db.faqItem.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    async () => (await import("@/content/faq-seed")).seedFaq.map((f, i) => ({ id: `seed-${i}`, question: f.question, answer: f.answer })),
  );
  return rows
    .map((r) => ({ id: r.id, q: (r.question as L)[locale] ?? "", a: (r.answer as L)[locale] ?? "" }))
    .filter((f) => f.q && f.a);
}

export type Review = { id: string; author: string; text: string; language: string };

/** Only published reviews whose authors agreed to publication. Shown as written, never translated. */
export async function getTestimonials(): Promise<Review[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.testimonials);
  const rows = await orBuildFallback(
    () => db.testimonial.findMany({ where: { isPublished: true, consentConfirmed: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    () => [],
  );
  return rows.map((r) => ({ id: r.id, author: r.authorName, text: r.text, language: r.language }));
}

export type StudioPhotoView = { id: string; url: string; alt: L };

export async function getStudioPhotos(): Promise<StudioPhotoView[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.about);
  const rows = await orBuildFallback(
    () => db.studioPhoto.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: { media: true } }),
    () => [],
  );
  return rows.map((r) => ({ id: r.id, url: mediaUrl(r.media.storageKey), alt: r.alt as L }));
}

export type EquipmentItemView = { id: string; name: string; photoUrl: string | null };
export type EquipmentView = { id: string; title: L; items: EquipmentItemView[] };

export async function getEquipment(): Promise<EquipmentView[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.about);
  const groups = await orBuildFallback(
    () => db.equipmentGroup.findMany({ orderBy: { sortOrder: "asc" }, include: { items: { orderBy: { sortOrder: "asc" }, include: { media: true } } } }),
    () => [],
  );
  return groups
    .filter((g) => g.items.length)
    .map((g) => ({ id: g.id, title: g.title as L, items: g.items.map((i) => ({ id: i.id, name: i.name, photoUrl: i.media ? mediaUrl(i.media.storageKey) : (bundledEquipmentPhotos[i.name] ?? null) })) }));
}
