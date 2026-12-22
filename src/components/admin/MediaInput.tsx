"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { newUploadKey, type MediaKind } from "@/lib/upload-key";

type Value = { id: string; url: string; name: string } | null;

type Uploaded = { id: string; url: string; name: string };

async function answer(res: Response): Promise<Uploaded> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Ошибка загрузки (${res.status})`);
  return data;
}

/** Where files go is a server setting; asked once per page load, asked again after a failure. */
let direct: Promise<boolean> | null = null;
function isDirect() {
  direct ??= fetch("/api/admin/media", { cache: "no-store" })
    .then(async (r) => {
      if (r.status === 401) throw new Error("Сеанс закончился — войдите в админку заново.");
      if (!r.ok) throw new Error(`Ошибка загрузки (${r.status})`);
      return Boolean((await r.json()).direct);
    })
    .catch((e) => {
      direct = null;
      throw e;
    });
  return direct;
}

async function uploadThroughSite(file: File, kind: MediaKind) {
  return answer(
    await fetch(`/api/admin/media?kind=${kind}`, {
      method: "POST",
      headers: { "content-type": file.type || "application/octet-stream", "x-file-name": encodeURIComponent(file.name) },
      body: file,
    }),
  );
}

/** Straight to the private file store (no 4.5 MB limit of hosting functions), then the site checks and registers it. */
async function uploadDirect(file: File, kind: MediaKind, onPercent: (p: number) => void) {
  const key = newUploadKey(kind, file.name);
  if (!key) throw new Error(kind === "AUDIO" ? "Подходят файлы MP3, WAV, FLAC, M4A или OGG." : "Подходят фото JPG, PNG или WebP.");
  const { upload } = await import("@vercel/blob/client"); // only needed here, keeps admin pages light
  await upload(key, file, {
    access: "private",
    handleUploadUrl: "/api/admin/media/direct",
    clientPayload: kind,
    contentType: file.type || undefined,
    multipart: file.size > 20 * 1024 * 1024,
    onUploadProgress: (p) => onPercent(p.percentage),
  });
  return answer(
    await fetch("/api/admin/media/direct", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, kind, name: file.name }),
    }),
  );
}

/**
 * File picker that uploads immediately and keeps the resulting media id
 * in a hidden input, so the surrounding form only submits ids (no large bodies in Server Actions).
 */
export function MediaInput({ name, label, kind, initial, required, hint }: { name: string; label: string; kind: MediaKind; initial: Value; required?: boolean; hint?: string }) {
  const [value, setValue] = useState<Value>(initial);
  const [state, setState] = useState<{ busy: boolean; percent?: number; error?: string }>({ busy: false });
  // A file chosen before the page is interactive would be silently lost — keep the picker disabled until then.
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- runs once after hydration
  useEffect(() => setReady(true), []);

  const upload = async (file: File) => {
    setState({ busy: true });
    try {
      const max = kind === "AUDIO" ? 100 : 10;
      if (file.size > max * 1024 * 1024) throw new Error(`Файл слишком большой: ${(file.size / 1024 / 1024).toFixed(1)} МБ, а можно до ${max} МБ.`);
      const data = (await isDirect()) ? await uploadDirect(file, kind, (percent) => setState({ busy: true, percent })) : await uploadThroughSite(file, kind);
      setValue({ id: data.id, url: data.url, name: data.name });
      setState({ busy: false });
    } catch (e) {
      // Browser network errors come in English ("Failed to fetch").
      const known = e instanceof Error && /[а-яё]/i.test(e.message);
      setState({ busy: false, error: known ? (e as Error).message : "Не удалось загрузить файл. Проверьте интернет и попробуйте ещё раз." });
    }
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">
        {label}
        {required && <span className="text-accent-ink"> *</span>}
      </legend>
      <input type="hidden" name={name} value={value?.id ?? ""} />
      {value && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface/50 p-3 text-sm">
          {kind === "AUDIO" ? (
            <audio controls preload="none" src={value.url} className="h-9 max-w-full" aria-label={`Прослушать: ${value.name}`} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- admin preview of a just-uploaded file
            <img src={value.url} alt="" className="size-16 rounded object-cover" />
          )}
          <span className="break-all text-muted">{value.name}</span>
          {!required && (
            <button type="button" onClick={() => setValue(null)} className="ml-auto rounded-full border border-line px-3 py-1 text-xs font-medium hover:border-fg">
              Убрать
            </button>
          )}
        </div>
      )}
      <label className="flex cursor-pointer flex-col gap-1 text-sm">
        <span className="sr-only">{label}: выбрать файл</span>
        <input
          type="file"
          disabled={!ready || state.busy}
          accept={kind === "AUDIO" ? "audio/mpeg,audio/wav,audio/x-wav,audio/flac,audio/mp4,audio/ogg,.mp3,.wav,.flac,.m4a,.ogg" : "image/jpeg,image/png,image/webp"}
          aria-label={`${label}: выбрать файл`}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
          className="text-sm file:mr-3 file:rounded-full file:border file:border-line file:bg-elevated file:px-4 file:py-1.5 file:text-sm file:font-medium"
        />
      </label>
      {state.busy && (
        <p className="flex items-center gap-2 text-sm text-muted" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Загружаем…{state.percent !== undefined && ` ${Math.round(state.percent)}%`}
        </p>
      )}
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {hint && <p className="text-xs text-subtle">{hint}</p>}
    </fieldset>
  );
}
