import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { readJson, sameOrigin } from "@/lib/server/request";
import { checkDirectUpload, LIMITS, storageDriverName, UploadError, uploadMessages } from "@/lib/server/storage";
import { isUploadKey } from "@/lib/upload-key";

/**
 * Uploads that go from the browser straight to the private Vercel Blob store (used when files are
 * kept there: Vercel functions accept request bodies up to 4.5 MB, tracks and photos are bigger).
 *
 * POST — issues a token for ONE file: this exact random key, size cap, no overwriting, 30 minutes.
 * PUT  — after the upload: checks size and real file type in the store, then registers the file.
 */
async function guard(req: Request) {
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "Нужно войти в админку." }, { status: 401 }) };
  if (!sameOrigin(req)) return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  if (storageDriverName() !== "vercel-blob") return { error: NextResponse.json({ error: "not available" }, { status: 404 }) };
  return { user };
}

const kindSchema = z.enum(["AUDIO", "IMAGE"]);

export async function POST(req: Request) {
  const { error } = await guard(req);
  if (error) return error;
  try {
    const body = (await readJson(req)) as HandleUploadBody;
    // Only token requests: "upload completed" callbacks aren't used (the browser calls PUT instead).
    if (body?.type !== "blob.generate-client-token") return NextResponse.json({ error: "invalid" }, { status: 400 });
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const kind = kindSchema.parse(clientPayload);
        if (!isUploadKey(kind, pathname)) throw new Error("bad key");
        return { maximumSizeInBytes: LIMITS[kind], addRandomSuffix: false, allowOverwrite: false, validUntil: Date.now() + 30 * 60_000 };
      },
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error("[media] token", e);
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
}

const doneSchema = z.object({ key: z.string().max(200), kind: kindSchema, name: z.string().max(1000) }).refine((v) => isUploadKey(v.kind, v.key));

export async function PUT(req: Request) {
  const { user, error } = await guard(req);
  if (error) return error;
  const parsed = doneSchema.safeParse(await readJson(req).catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { key, kind, name } = parsed.data;
  // Already registered: a repeated call must neither duplicate nor (on a failed check) delete a file in use.
  if (await db.media.findUnique({ where: { storageKey: key }, select: { id: true } })) return NextResponse.json({ error: "invalid" }, { status: 409 });
  try {
    const file = await checkDirectUpload(key, kind);
    const media = await db.media.create({
      data: { kind, storageKey: key, mimeType: file.mime, sizeBytes: file.size, originalName: name.slice(0, 200) || "file", uploadedById: user.id },
    });
    return NextResponse.json({ id: media.id, url: `/media/${key}`, name: media.originalName, size: file.size }, { status: 201 });
  } catch (e) {
    if (e instanceof UploadError) return NextResponse.json({ error: uploadMessages[e.code] }, { status: e.code === "too_large" ? 413 : 415 });
    throw e;
  }
}
