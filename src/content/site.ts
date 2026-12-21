/**
 * Site settings TYPE and fallback values. The real values live in the `SiteSettings`
 * database row (Admin → Settings) and are read via getSettings() in src/lib/server/content.ts.
 * Every contact field is EMPTY until the owner provides real data — empty fields are hidden.
 */
import type { L } from "./types";

export type SiteSettings = {
  siteName: string;
  siteUrl: string;
  currency: "EUR";
  phone: string | null;
  email: string | null;
  telegram: string | null; // username without @
  whatsapp: string | null; // international number, digits only
  instagram: string | null; // username
  address: L | null;
  geo: { lat: number; lng: number } | null;
  openingHours: L | null;
};

export const siteSettings: SiteSettings = {
  siteName: process.env.NEXT_PUBLIC_SITE_NAME ?? "EchoRoom",
  // Runtime SITE_URL first (server), then the host's own address (Render sets RENDER_EXTERNAL_URL).
  siteUrl:
    process.env.SITE_URL ??
    process.env.RENDER_EXTERNAL_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined) ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000",
  currency: "EUR",
  phone: null,
  email: null,
  telegram: null,
  whatsapp: null,
  instagram: null,
  address: null,
  geo: null,
  openingHours: null,
};


