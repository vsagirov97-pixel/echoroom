"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Turnstile, turnstileOn } from "@/components/site/Turnstile";

type T = Dictionary["dataRequest"];
const inputCls = "w-full rounded-md border border-line bg-elevated px-4 py-3 text-base text-fg focus:border-accent focus:outline-none";

/** Request form, or — when opened from the emailed link — the confirmation step. */
export function DataRequestForm({ t, locale }: { t: T; locale: Locale }) {
  const token = useSearchParams().get("token");
  return token ? <Confirm t={t} token={token} /> : <RequestForm t={t} locale={locale} />;
}

function RequestForm({ t, locale }: { t: T; locale: Locale }) {
  const [startedAt] = useState(() => Date.now());
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "limited">("idle");
  const [kind, setKind] = useState<"ACCESS" | "DELETE">("ACCESS");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileRun, setTurnstileRun] = useState(0); // a token works once

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    const res = await fetch("/api/privacy-requests", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), kind, locale, startedAt, website: form.get("website") ?? "", turnstileToken: turnstileToken || undefined }),
    }).catch(() => null);
    setState(res?.ok ? "sent" : res?.status === 429 ? "limited" : "error");
    if (!res?.ok) {
      setTurnstileToken("");
      setTurnstileRun((n) => n + 1);
    }
  };

  if (state === "sent") {
    return (
      <p role="status" className="flex gap-3 rounded-lg border border-success/30 bg-success/5 p-5 text-success">
        <CircleCheck className="size-5 shrink-0" aria-hidden />
        {t.sent}
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2 text-sm font-medium">
        {t.email}
        <input name="email" type="email" required autoComplete="email" className={inputCls} />
      </label>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t.kind}</legend>
        <div className="flex flex-col gap-2 sm:flex-row">
          {(["ACCESS", "DELETE"] as const).map((k) => (
            <label key={k} className="flex flex-1 cursor-pointer items-center gap-3 rounded-md border border-line px-4 py-3 has-[:checked]:border-fg">
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="accent-accent" />
              {k === "ACCESS" ? t.access : t.delete}
            </label>
          ))}
        </div>
      </fieldset>
      {/* Honeypot: hidden from people, tempting for bots */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input tabIndex={-1} autoComplete="off" name="website" />
      </div>
      <p className="text-sm text-muted">{t.note}</p>
      <Turnstile key={turnstileRun} onToken={setTurnstileToken} locale={locale} />
      {(state === "error" || state === "limited") && (
        <p role="alert" className="text-sm text-danger">
          {state === "limited" ? t.rateLimited : t.error}
        </p>
      )}
      <div>
        <Button type="submit" disabled={state === "sending" || (turnstileOn && !turnstileToken)}>
          {state === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {t.submit}
        </Button>
      </div>
    </form>
  );
}

function Confirm({ t, token }: { t: T; token: string }) {
  const [state, setState] = useState<"idle" | "sending" | "confirmed" | "invalid" | "expired" | "done" | "error">("idle");
  // Confirmation needs a click (POST): mail scanners that open links must not confirm by themselves.
  const confirm = async () => {
    setState("sending");
    const res = await fetch("/api/privacy-requests/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => null);
    const data = ((await res?.json().catch(() => ({}))) ?? {}) as { ok?: boolean; error?: "invalid" | "expired" | "done" };
    setState(res?.ok ? "confirmed" : (data.error ?? "error"));
  };
  if (state === "confirmed") {
    return (
      <p role="status" className="flex gap-3 rounded-lg border border-success/30 bg-success/5 p-5 text-success">
        <CircleCheck className="size-5 shrink-0" aria-hidden />
        {t.confirmed}
      </p>
    );
  }
  const message = state === "invalid" ? t.invalid : state === "expired" ? t.expired : state === "done" ? t.done : state === "error" ? t.error : null;
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-4xl">{t.confirmTitle}</h2>
      <p className="text-muted">{t.confirmText}</p>
      {message && (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      )}
      <div>
        <Button onClick={() => void confirm()} disabled={state === "sending"}>
          {state === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {t.confirm}
        </Button>
      </div>
    </div>
  );
}
