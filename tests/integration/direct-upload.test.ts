/**
 * Files the browser puts straight into Vercel Blob: what is accepted, what is refused and removed.
 * The Blob service itself is replaced by an in-memory store — the live exchange is NOT covered here.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { checkDirectUpload, LIMITS, UploadError } from "@/lib/server/storage";
import { isUploadKey, newUploadKey } from "@/lib/upload-key";

const store = new Map<string, { head: Buffer; size: number }>();
vi.mock("@vercel/blob", () => ({
  head: async (k: string) => {
    if (!store.has(k)) throw new Error("not found");
    return { size: store.get(k)!.size };
  },
  get: async (k: string) => ({ stream: new Response(new Uint8Array(store.get(k)!.head)).body }),
  del: async (k: string) => void store.delete(k),
  put: async () => undefined,
}));

const WAV = Buffer.from("RIFF\0\0\0\0WAVEfmt ", "latin1");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);
const previous = process.env.BLOB_READ_WRITE_TOKEN;

describe("direct uploads", () => {
  beforeEach(() => {
    store.clear();
    process.env.BLOB_READ_WRITE_TOKEN = "test";
  });
  afterAll(() => {
    if (previous === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = previous;
  });

  it("keys: random, per kind, no other folders or extensions", () => {
    const k = newUploadKey("AUDIO", "Моя песня.MP3")!;
    expect(isUploadKey("AUDIO", k)).toBe(true);
    expect(isUploadKey("IMAGE", k)).toBe(false);
    expect(newUploadKey("AUDIO", "Моя песня.MP3")).not.toBe(k);
    expect(newUploadKey("IMAGE", "virus.svg")).toBeNull();
    for (const bad of ["audio/../img/x.mp3", "audio/x.mp3", `${k}/x`, `x/${k}`]) expect(isUploadKey("AUDIO", bad), bad).toBe(false);
  });

  it("accepts a real file and reports its true type", async () => {
    store.set("audio/a.mp3", { head: WAV, size: 30 * 1024 * 1024 });
    expect(await checkDirectUpload("audio/a.mp3", "AUDIO")).toEqual({ mime: "audio/wav", size: 30 * 1024 * 1024 });
    expect(store.has("audio/a.mp3")).toBe(true);
  });

  it.each([
    ["unsupported", Buffer.from("<html><script>..", "latin1"), 100, "AUDIO"],
    ["wrong_kind", PNG, 100, "AUDIO"],
    ["too_large", PNG, LIMITS.IMAGE + 1, "IMAGE"],
    ["empty", PNG, 0, "IMAGE"],
  ] as const)("refuses and deletes: %s", async (code, head, size, kind) => {
    store.set("k", { head, size });
    const e = await checkDirectUpload("k", kind).catch((x) => x);
    expect(e).toBeInstanceOf(UploadError);
    expect((e as UploadError).code).toBe(code);
    expect(store.has("k")).toBe(false);
  });
});
