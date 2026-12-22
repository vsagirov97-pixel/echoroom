"use client";

import { startTransition, useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { ConnectState } from "@/app/admin/integration-actions";

/** Two clicks instead of ids and settings: switch the bot on, then open it and press Start. */
export function TelegramConnect({ action, label, className }: { action: () => Promise<ConnectState>; label: string; className: string }) {
  const [state, run, pending] = useActionState(action, undefined);
  const router = useRouter();
  const url = state?.url;
  useEffect(() => {
    if (!url) return;
    // Back from Telegram: show whether the chat has been linked.
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [url, router]);
  return (
    <div>
      {url ? (
        <>
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center rounded-full bg-fg px-6 font-semibold text-canvas hover:bg-ink">
            Открыть бота и нажать «Старт»
          </a>
          <p className="mt-2 text-sm text-muted">Откроется Telegram. Нажмите там «Старт» и вернитесь сюда. Ссылка личная и действует 30 минут, никому её не отправляйте.</p>
        </>
      ) : (
        <button type="button" disabled={pending} onClick={() => startTransition(run)} className={className}>
          {pending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}
          {label}
        </button>
      )}
      {state?.error && <p role="alert" className="mt-3 rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{state.error}</p>}
    </div>
  );
}
