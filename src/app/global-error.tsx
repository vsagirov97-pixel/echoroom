"use client";

import { useEffect } from "react";
import { defaultLocale, isLocale } from "@/i18n/config";
import { errorTexts } from "@/i18n/error-texts";

/** Last resort: the layout itself failed. Has its own document and styles (globals.css isn't loaded here). */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const seg = typeof window === "undefined" ? "" : window.location.pathname.split("/")[1];
  const locale = isLocale(seg) ? seg : defaultLocale;
  const t = errorTexts[locale];
  const button = { font: "inherit", fontWeight: 600, padding: "12px 24px", borderRadius: 999, cursor: "pointer", textDecoration: "none", border: "1px solid #1c1917" } as const;
  return (
    <html lang={locale}>
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f4eee4", color: "#1c1917", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 24, boxSizing: "border-box" }}>
        <title>{t.title}</title>
        <main role="alert">
          <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 40, margin: 0 }}>{t.title}</h1>
          <p style={{ color: "#4a433d" }}>{t.text}</p>
          <p style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button type="button" onClick={() => retry()} style={{ ...button, background: "#b4532f", borderColor: "#b4532f", color: "#fff" }}>{t.retry}</button>
            <a href={`/${locale}`} style={{ ...button, color: "inherit" }}>{t.home}</a>
          </p>
        </main>
      </body>
    </html>
  );
}
