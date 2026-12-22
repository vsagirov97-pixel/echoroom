import "server-only";
import { db } from "./db";
import { deleteFile } from "./storage";

/** Files uploaded more than a day ago and not used anywhere are deleted (replaced or abandoned uploads). */
export async function removeOrphanMedia(now = new Date()) {
  const orphans = await db.media.findMany({
    where: { createdAt: { lt: new Date(now.getTime() - 86_400_000) }, audioFor: { none: {} }, compareFor: { none: {} }, coverFor: { none: {} }, photoFor: { none: {} }, equipmentFor: { none: {} } },
    take: 50,
  });
  for (const m of orphans) {
    await deleteFile(m.storageKey);
    await db.media.delete({ where: { id: m.id } });
  }
  return orphans.length;
}
