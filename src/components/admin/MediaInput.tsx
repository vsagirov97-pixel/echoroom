"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

type Value = { id: string; url: string; name: string } | null;

/**
 * File picker that uploads immediately to /api/admin/media and keeps the resulting media id
 * in a hidden input, so the surrounding form only submits ids (no large bodies in Server Actions).
 */
export function MediaInput({ name, label, kind, initial, required, hint }: { name: string; label: string; kind: "AUDIO" | "IMAGE"; initial: Value; required?: boolean; hint?: string }) {
  const [value, setValue] = useState<Value>(initial);
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  // A file chosen before the page is interactive would be silently lost — keep the picker disabled until then.
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- runs once after hydration
  useEffect(() => setReady(true), []);

  const upload = async (file: File) => {
    setState({ busy: true });
    try {
      const res = await fetch(`/api/admin/media?kind=${kind}`, {
        method: "POST",
        headers: { "content-type": file.type || "application/octet-stream", "x-file-name": encodeURIComponent(file.name) },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 413 && !data.error) throw new Error("Файл слишком большой для этого хостинга. На тестовом Vercel — до 4,5 МБ на файл.");
      if (!res.ok) throw new Error(data.error ?? `Ошибка загрузки (${res.status})`);
      setValue({ id: data.id, url: data.url, name: data.name });
      setState({ busy: false });
    } catch (e) {
      setState({ busy: false, error: e instanceof Error ? e.message : "Ошибка загрузки" });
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
          <Loader2 className="size-4 animate-spin" aria-hidden /> Загружаем…
        </p>
      )}
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {hint && <p className="text-xs text-subtle">{hint}</p>}
    </fieldset>
  );
}
