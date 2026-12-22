import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { saveUpload, storageDriverName, UploadError, uploadMessages } from "@/lib/server/storage";
import { sameOrigin } from "@/lib/server/request";

function fileName(header: string | null) {
  try {
    return decodeURIComponent(header || "file").slice(0, 200);
  } catch {
    return "file"; // malformed %-encoding must not lose an uploaded file
  }
}

/** GET — how the browser should upload: `direct` = straight to the file store (see ./direct). */
export async function GET() {
  if (!(await currentUser())) return NextResponse.json({ error: "Нужно войти в админку." }, { status: 401 });
  return NextResponse.json({ direct: storageDriverName() === "vercel-blob" });
}

/**
 * POST /api/admin/media?kind=AUDIO|IMAGE — raw file in the body, original name in X-File-Name.
 * Admins only. Streams to storage with a size cap and checks the real file type.
 */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Нужно войти в админку." }, { status: 401 });
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const kind = new URL(req.url).searchParams.get("kind");
  if (kind !== "AUDIO" && kind !== "IMAGE") return NextResponse.json({ error: "kind" }, { status: 400 });
  if (!req.body) return NextResponse.json({ error: uploadMessages.empty }, { status: 400 });
  // Serverless hosts have no writable disk: a storage service must be connected first.
  if (process.env.VERCEL && storageDriverName() === "local") {
    return NextResponse.json({ error: "Хранилище файлов не подключено: Vercel → проект → Storage → Blob → Connect, затем Redeploy." }, { status: 503 });
  }
  try {
    const saved = await saveUpload(req.body, kind);
    const name = fileName(req.headers.get("x-file-name"));
    const media = await db.media.create({
      data: { kind, storageKey: saved.storageKey, mimeType: saved.mime, sizeBytes: saved.size, originalName: name, uploadedById: user.id },
    });
    return NextResponse.json({ id: media.id, url: `/media/${media.storageKey}`, name, size: saved.size }, { status: 201 });
  } catch (e) {
    if (e instanceof UploadError) return NextResponse.json({ error: uploadMessages[e.code] }, { status: e.code === "too_large" ? 413 : 415 });
    throw e;
  }
}
