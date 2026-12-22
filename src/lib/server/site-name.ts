import "server-only";
import { siteSettings } from "@/content/site";
import { db } from "./db";

/** Studio name from Admin → Settings for emails and calendar events. Read directly: jobs run outside the page cache. */
export async function siteName() {
  const row = await db.siteSettings.findUnique({ where: { id: 1 }, select: { siteName: true } });
  return row?.siteName || siteSettings.siteName;
}
