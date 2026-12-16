import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat, open } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { randomToken } from "./crypto";

/**
 * File storage for uploaded media. Local disk for now (UPLOAD_DIR, default ./.data/uploads,
 * outside the source tree). The same four functions can later be implemented for
 * Cloudflare R2 / S3 without touching the rest of the app.
 */
const ROOT = path.resolve(process.env.UPLOAD_DIR ?? ".data/uploads");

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

/** Streams a request body to disk with a size cap, then validates the content type by its bytes. */
export async function saveUpload(body: ReadableStream<Uint8Array>, expected: Kind): Promise<{ storageKey: string; mime: string; size: number }> {
  await mkdir(path.join(ROOT, "tmp"), { recursive: true });
  const tmp = path.join(ROOT, "tmp", randomToken(12));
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
    await mkdir(path.dirname(path.join(ROOT, storageKey)), { recursive: true });
    await rename(tmp, path.join(ROOT, storageKey));
    return { storageKey, mime: detected.mime, size };
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
}

function resolveKey(key: string) {
  const full = path.resolve(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("bad key"); // no path traversal
  return full;
}

export async function fileInfo(key: string) {
  try {
    return await stat(resolveKey(key));
  } catch {
    return null;
  }
}

export function readStream(key: string, range?: { start: number; end: number }) {
  return Readable.toWeb(createReadStream(resolveKey(key), range)) as ReadableStream<Uint8Array>;
}

export async function deleteFile(key: string) {
  await rm(resolveKey(key), { force: true });
}
