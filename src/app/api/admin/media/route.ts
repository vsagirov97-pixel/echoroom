import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { saveUpload, storageDriverName, UploadError } from "@/lib/server/storage";
import { sameOrigin } from "@/lib/server/request";

const messages: Record<UploadError["code"], string> = {
  too_large: "Файл слишком большой (аудио до 100 МБ, изображения до 10 МБ).",
  unsupported: "Неподдерживаемый формат. Аудио: MP3, WAV, FLAC, M4A, OGG. Изображения: JPG, PNG, WebP.",
  empty: "Файл пустой.",
  wrong_kind: "Это не тот тип файла: ожидалось аудио или изображение.",
};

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
  if (!req.body) return NextResponse.json({ error: messages.empty }, { status: 400 });
  // Serverless hosts have no writable disk: a storage service must be connected first.
  if (process.env.VERCEL && storageDriverName() === "local") {
    return NextResponse.json({ error: "Хранилище файлов не подключено: Vercel → проект → Storage → Blob → Connect, затем Redeploy." }, { status: 503 });
  }
  try {
    const saved = await saveUpload(req.body, kind);
    const name = decodeURIComponent(req.headers.get("x-file-name") ?? "file").slice(0, 200);
    const media = await db.media.create({
      data: { kind, storageKey: saved.storageKey, mimeType: saved.mime, sizeBytes: saved.size, originalName: name, uploadedById: user.id },
    });
    return NextResponse.json({ id: media.id, url: `/media/${media.storageKey}`, name, size: saved.size }, { status: 201 });
  } catch (e) {
    if (e instanceof UploadError) return NextResponse.json({ error: messages[e.code] }, { status: e.code === "too_large" ? 413 : 415 });
    throw e;
  }
}
