"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { toPublicPath } from "@/i18n/config";

const noop = () => () => {};

/** Path the HTML document was loaded with; unlike `location`, client navigation doesn't change it. */
function documentPath(): string | null {
  const nav = performance.getEntriesByType("navigation")[0];
  return nav ? new URL(nav.name).pathname : null;
}

/**
 * Current public (localized) path, safe to branch on while rendering.
 * If a visitor clicks a link before the whole page is hydrated, usePathname() already returns the
 * new page while React is still matching the old page's HTML — a mismatch that makes React
 * throw the HTML away and render everything again. During hydration this returns the document's
 * own path, then switches to the current one.
 */
export function usePublicPath(): string {
  const pathname = usePathname();
  const path = useSyncExternalStore(
    noop,
    () => pathname,
    () => (typeof window === "undefined" ? pathname : (documentPath() ?? pathname)),
  );
  return toPublicPath(path);
}
