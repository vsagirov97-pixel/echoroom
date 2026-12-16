"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button } from "@/components/ui";

export type Consent = { v: 1; analytics: boolean; ts: number };
const COOKIE = "consent";
const OPEN_EVENT = "echoroom:open-cookie-settings";
export const CONSENT_EVENT = "echoroom:consent";

export function readConsent(): Consent | null {
  if (typeof document === "undefined") return null;
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE}=`));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw.slice(COOKIE.length + 1)));
    return parsed?.v === 1 ? (parsed as Consent) : null;
  } catch {
    return null;
  }
}

function writeConsent(analytics: boolean) {
  const value: Consent = { v: 1, analytics, ts: Date.now() };
  // 6 months, then ask again.
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(value))}; path=/; max-age=${60 * 60 * 24 * 182}; samesite=lax`;
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

type Labels = {
  title: string;
  text: string;
  acceptAll: string;
  rejectAll: string;
  customize: string;
  save: string;
  necessary: string;
  necessaryText: string;
  analytics: string;
  analyticsText: string;
  policy: string;
};

const subscribe = (cb: () => void) => {
  window.addEventListener(CONSENT_EVENT, cb);
  return () => window.removeEventListener(CONSENT_EVENT, cb);
};

export function CookieConsent({ labels, policyHref }: { labels: Labels; policyHref: string }) {
  const hasConsent = useSyncExternalStore(subscribe, () => readConsent() !== null, () => true);
  const [forced, setForced] = useState(false);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const open = () => {
      setAnalytics(readConsent()?.analytics ?? false);
      setCustom(true);
      setForced(true);
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  if (hasConsent && !forced) return null;

  const done = (value: boolean) => {
    writeConsent(value);
    setForced(false);
    setCustom(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-title"
      className="fixed inset-x-3 bottom-3 z-50 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:max-w-md"
    >
      <div className="card bg-elevated/95 p-5 shadow-2xl backdrop-blur-xl">
        <h2 id="cookie-title" className="font-display text-lg font-semibold">
          {labels.title}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {labels.text}{" "}
          <Link href={policyHref} className="text-accent-ink underline-offset-2 hover:underline">
            {labels.policy}
          </Link>
        </p>

        {custom && (
          <div className="mt-4 flex flex-col gap-3">
            <label className="flex items-start gap-3 rounded-xl border border-line p-3">
              <input type="checkbox" checked disabled className="mt-1 accent-accent" />
              <span>
                <span className="block text-sm font-medium">{labels.necessary}</span>
                <span className="block text-xs text-muted">{labels.necessaryText}</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 hover:border-line-strong">
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="mt-1 accent-accent"
              />
              <span>
                <span className="block text-sm font-medium">{labels.analytics}</span>
                <span className="block text-xs text-muted">{labels.analyticsText}</span>
              </span>
            </label>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {custom ? (
            <Button size="sm" onClick={() => done(analytics)}>
              {labels.save}
            </Button>
          ) : (
            <>
              <Button size="sm" onClick={() => done(true)}>
                {labels.acceptAll}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => done(false)}>
                {labels.rejectAll}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCustom(true)}>
                {labels.customize}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function CookieSettingsButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className="text-sm text-muted transition-colors hover:text-fg"
    >
      {label}
    </button>
  );
}
