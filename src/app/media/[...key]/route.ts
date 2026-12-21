import { db } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { fileInfo, readStream } from "@/lib/server/storage";

/**
 * GET /media/<key> — serves uploaded audio and images with HTTP Range support
 * (needed for seeking in the player). Files of works that are not published yet
 * are only served to a signed-in admin.
 */
export async function GET(req: Request, ctx: RouteContext<"/media/[...key]">) {
  const key = (await ctx.params).key.join("/");
  const media = await db.media.findUnique({
    where: { storageKey: key },
    include: {
      audioFor: { where: { isPublished: true, rightsConfirmed: true }, select: { id: true } },
      compareFor: { where: { isPublished: true, rightsConfirmed: true }, select: { id: true } },
      coverFor: { where: { isPublished: true, rightsConfirmed: true }, select: { id: true } },
      photoFor: { where: { isPublished: true }, select: { id: true } },
      equipmentFor: { select: { id: true } }, // the equipment list is always public
    },
  });
  if (!media) return new Response("Not found", { status: 404 });
  const isPublic = media.audioFor.length + media.compareFor.length + media.coverFor.length + media.photoFor.length + media.equipmentFor.length > 0;
  if (!isPublic && !(await currentUser())) return new Response("Not found", { status: 404 });

  const info = await fileInfo(key);
  if (!info) return new Response("Not found", { status: 404 });
  const size = info.size;
  const headers: Record<string, string> = {
    "content-type": media.mimeType,
    "accept-ranges": "bytes",
    // Keys are random and never reused; unpublished files must not sit in shared caches.
    "cache-control": isPublic ? "public, max-age=31536000, immutable" : "private, no-store",
    "x-content-type-options": "nosniff",
  };

  const range = req.headers.get("range");
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (m) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    if (!m[1]) end = size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    return new Response(await readStream(key, { start, end }), {
      status: 206,
      headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }
  return new Response(await readStream(key), { headers: { ...headers, "content-length": String(size) } });
}
