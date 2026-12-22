import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import os from "node:os";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { del as blobDel, get as blobGet, head as blobHead, put as blobPut } from "@vercel/blob";
import { randomToken } from "./crypto";

/**
 * File storage for uploaded media, with two drivers:
 *  - local disk (default): UPLOAD_DIR, default ./.data/uploads, outside the source tree;
 *  - S3-compatible (Cloudflare R2, AWS S3, MinIO): STORAGE_DRIVER=s3 + S3_BUCKET, S3_ENDPOINT,
 *    S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY;
 *  - Vercel Blob (private store): used automatically when BLOB_READ_WRITE_TOKEN is set (Vercel adds it
 *    when a Blob store is connected to the project).
 * Buckets/stores stay PRIVATE: files are always served through /media/…, which checks publication
 * and supports Range requests.
 * Uploads are first streamed to a local temp file (size cap + file-type check), then stored.
 * Exception — Vercel Blob: functions there accept bodies up to 4.5 MB only, so the browser uploads straight
 * to the private store with a one-file token, and checkDirectUpload() inspects the stored file afterwards.
 */
const ROOT = path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR ?? ".data/uploads");

export const LIMITS = { AUDIO: 100 * 1024 * 1024, IMAGE: 10 * 1024 * 1024 } as const;

type Kind = keyof typeof LIMITS;
type Detected = { kind: Kind; mime: string; ext: string };

/** Identify the file by its first bytes — the declared Content-Type and file name are not trusted. */
export function sniff(head: Buffer): Detected | null {
  const ascii = (from: number, len: number) => head.subarray(from, from + len).toString("latin1");
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE") return { kind: "AUDIO", mime: "audio/wav", ext: "wav" };
  if (ascii(0, 4) === "fLaC") return { kind: "AUDIO", mime: "audio/flac", ext: "flac" };
  if (ascii(0, 4) === "OggS") return { kind: "AUDIO", mime: "audio/ogg", ext: "ogg" };
  if (ascii(4, 4) === "ftyp" && /^(M4A |M4B |mp42|isom|dash)/.test(ascii(8, 4))) return { kind: "AUDIO", mime: "audio/mp4", ext: "m4a" };
  if (ascii(0, 3) === "ID3" || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) return { kind: "AUDIO", mime: "audio/mpeg", ext: "mp3" };
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return { kind: "IMAGE", mime: "image/jpeg", ext: "jpg" };
  if (ascii(1, 3) === "PNG" && head[0] === 0x89) return { kind: "IMAGE", mime: "image/png", ext: "png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return { kind: "IMAGE", mime: "image/webp", ext: "webp" };
  return null;
}

export class UploadError extends Error {
  constructor(public code: "too_large" | "unsupported" | "empty" | "wrong_kind") {
    super(code);
  }
}

/** What the admin sees when a file is refused. */
export const uploadMessages: Record<UploadError["code"], string> = {
  too_large: "Файл слишком большой (аудио до 100 МБ, изображения до 10 МБ).",
  unsupported: "Неподдерживаемый формат. Аудио: MP3, WAV, FLAC, M4A, OGG. Изображения: JPG, PNG, WebP.",
  empty: "Файл пустой.",
  wrong_kind: "Это не тот тип файла: ожидалось аудио или изображение.",
};

/** Streams a request body to a temp file with a size cap, validates the type by its bytes, then stores it. */
export async function saveUpload(body: ReadableStream<Uint8Array>, expected: Kind): Promise<{ storageKey: string; mime: string; size: number }> {
  // OS temp dir: the app folder is read-only on serverless hosts (Vercel).
  const tmpDir = path.join(os.tmpdir(), "echoroom-uploads");
  await mkdir(tmpDir, { recursive: true });
  const tmp = path.join(tmpDir, randomToken(12));
  let size = 0;
  const limit = LIMITS[expected];
  try {
    await pipeline(
      Readable.fromWeb(body as never),
      async function* (source: AsyncIterable<Buffer>) {
        for await (const chunk of source) {
          size += chunk.length;
          if (size > limit) throw new UploadError("too_large");
          yield chunk;
        }
      },
      createWriteStream(tmp),
    );
    if (size === 0) throw new UploadError("empty");
    const fh = await open(tmp, "r");
    const head = Buffer.alloc(16);
    await fh.read(head, 0, 16, 0);
    await fh.close();
    const detected = sniff(head);
    if (!detected) throw new UploadError("unsupported");
    if (detected.kind !== expected) throw new UploadError("wrong_kind");
    const storageKey = `${detected.kind === "AUDIO" ? "audio" : "img"}/${randomToken(18)}.${detected.ext}`;
    await driver().put(storageKey, tmp, detected.mime, size);
    return { storageKey, mime: detected.mime, size };
  } finally {
    await rm(tmp, { force: true });
  }
}

/** Checks a file the browser has already put into the store; removes it when it isn't acceptable. */
export async function checkDirectUpload(key: string, expected: Kind): Promise<{ mime: string; size: number }> {
  try {
    const info = await fileInfo(key);
    if (!info || info.size === 0) throw new UploadError("empty");
    if (info.size > LIMITS[expected]) throw new UploadError("too_large");
    const head = Buffer.from(await new Response(await readStream(key, { start: 0, end: 15 })).arrayBuffer());
    const detected = sniff(head);
    if (!detected) throw new UploadError("unsupported");
    if (detected.kind !== expected) throw new UploadError("wrong_kind");
    return { mime: detected.mime, size: info.size };
  } catch (e) {
    if (e instanceof UploadError) await deleteFile(key).catch((err) => console.error("[storage] cleanup", err));
    throw e;
  }
}

type Driver = {
  put(key: string, file: string, mime: string, size: number): Promise<void>;
  info(key: string): Promise<{ size: number } | null>;
  read(key: string, range?: { start: number; end: number }): Promise<ReadableStream<Uint8Array>>;
  remove(key: string): Promise<void>;
};

const local: Driver = {
  async put(key, file) {
    const dest = resolveKey(key);
    await mkdir(path.dirname(dest), { recursive: true });
    // rename() fails across filesystems (temp dir on another disk): fall back to copying.
    await rename(file, dest).catch(async () => pipeline(createReadStream(file), createWriteStream(dest)));
  },
  async info(key) {
    try {
      return { size: (await stat(/* turbopackIgnore: true */ resolveKey(key))).size };
    } catch {
      return null;
    }
  },
  async read(key, range) {
    return Readable.toWeb(createReadStream(/* turbopackIgnore: true */ resolveKey(key), range)) as ReadableStream<Uint8Array>;
  },
  async remove(key) {
    await rm(resolveKey(key), { force: true });
  },
};

let s3client: S3Client | null = null;
function s3() {
  s3client ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: Boolean(process.env.S3_FORCE_PATH_STYLE), // MinIO
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
  });
  return s3client;
}
const Bucket = () => process.env.S3_BUCKET ?? "";

const s3driver: Driver = {
  async put(key, file, mime, size) {
    await s3().send(new PutObjectCommand({ Bucket: Bucket(), Key: key, Body: createReadStream(file), ContentType: mime, ContentLength: size }));
  },
  async info(key) {
    try {
      const h = await s3().send(new HeadObjectCommand({ Bucket: Bucket(), Key: key }));
      return { size: Number(h.ContentLength ?? 0) };
    } catch {
      return null;
    }
  },
  async read(key, range) {
    const r = await s3().send(new GetObjectCommand({ Bucket: Bucket(), Key: key, Range: range ? `bytes=${range.start}-${range.end}` : undefined }));
    return r.Body!.transformToWebStream() as ReadableStream<Uint8Array>;
  },
  async remove(key) {
    await s3().send(new DeleteObjectCommand({ Bucket: Bucket(), Key: key }));
  },
};

const blobDriver: Driver = {
  async put(key, file, mime) {
    await blobPut(key, createReadStream(file), { access: "private", contentType: mime, addRandomSuffix: false });
  },
  async info(key) {
    try {
      return { size: (await blobHead(key)).size };
    } catch {
      return null;
    }
  },
  async read(key, range) {
    const r = await blobGet(key, { access: "private", headers: range ? { range: `bytes=${range.start}-${range.end}` } : undefined });
    if (!r || !r.stream) throw new Error(`blob not found: ${key}`);
    return r.stream;
  },
  async remove(key) {
    await blobDel(key);
  },
};

export const storageDriverName = () =>
  process.env.STORAGE_DRIVER === "s3" ? "s3" : process.env.BLOB_READ_WRITE_TOKEN ? "vercel-blob" : "local";
const driver = () => ({ s3: s3driver, "vercel-blob": blobDriver, local })[storageDriverName()];

function resolveKey(key: string) {
  const full = path.resolve(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("bad key"); // no path traversal
  return full;
}

export const fileInfo = (key: string) => driver().info(key);
export const readStream = (key: string, range?: { start: number; end: number }) => driver().read(key, range);
export const deleteFile = (key: string) => driver().remove(key);
