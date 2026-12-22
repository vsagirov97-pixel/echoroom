/** Storage keys of uploads sent straight from the browser. Shared by the browser and the server check. */
export type MediaKind = "AUDIO" | "IMAGE";

const EXT = { AUDIO: ["mp3", "wav", "flac", "m4a", "ogg"], IMAGE: ["jpg", "jpeg", "png", "webp"] } as const;
const FOLDER = { AUDIO: "audio", IMAGE: "img" } as const;

/** Random key for a new file, or null when the file name has an unsupported extension. */
export function newUploadKey(kind: MediaKind, fileName: string): string | null {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!(EXT[kind] as readonly string[]).includes(ext)) return null;
  const id = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join("");
  return `${FOLDER[kind]}/${id}.${ext}`;
}

export function isUploadKey(kind: MediaKind, key: string) {
  return new RegExp(`^${FOLDER[kind]}/[0-9a-f]{36}\\.(${EXT[kind].join("|")})$`).test(key);
}
