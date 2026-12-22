"use client";

import { ErrorScreen } from "@/components/ErrorScreen";
import { defaultLocale, isLocale } from "@/i18n/config";
import { errorTexts } from "@/i18n/error-texts";

/** Shown inside the normal header/footer when a public page fails to render. */
export default function PublicError({ error, retry }: { error: unknown; retry: () => void }) {
  const seg = typeof window === "undefined" ? "" : window.location.pathname.split("/")[1];
  const locale = isLocale(seg) ? seg : defaultLocale;
  const t = errorTexts[locale];
  return <ErrorScreen error={error} retry={retry} title={t.title} text={t.text} retryLabel={t.retry} home={`/${locale}`} homeLabel={t.home} />;
}
