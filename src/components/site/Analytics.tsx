"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { isLocale, pathnames, toPublicPath } from "@/i18n/config";
import { analyticsAllowed, startAnalytics, stopAnalytics, track, trackPageView, type AnalyticsEvent } from "@/lib/analytics";
import { CONSENT_EVENT, readConsent } from "./CookieConsent";

function clickEvent(link: HTMLElement): [AnalyticsEvent, Record<string, unknown>] | null {
  const mark = link.dataset.analytics;
  if (mark?.startsWith("messenger_") || mark?.startsWith("social_")) return ["click_messenger", { channel: mark.replace(/^\w+?_/, "") }];
  if (mark?.startsWith("contact_")) return ["click_contact", { channel: mark.slice("contact_".length) }];
  const url = link instanceof HTMLAnchorElement ? new URL(link.href, location.href) : null;
  const [lang, seg] = url?.origin === location.origin ? url.pathname.split("/").filter(Boolean) : [];
  if (isLocale(lang) && seg === pathnames.booking[lang]) return ["click_booking", { place: mark ?? "link", service: url!.searchParams.get("service") ?? undefined }];
  return null;
}

function pageEvents() {
  trackPageView();
  const [lang, seg, slug] = location.pathname.split("/").filter(Boolean);
  if (!isLocale(lang)) return;
  if (seg === pathnames.pricing[lang]) track("view_pricing");
  if (seg === pathnames.services[lang] && slug) track("view_service", { service: slug });
}

/** Rendered only when a measurement ID is set. Loads GA4 after consent and reports page views and key clicks. */
export function Analytics() {
  const path = toPublicPath(usePathname());
  // Consent given right after opening a page must not count that page twice.
  const reported = useRef(false);

  useEffect(() => {
    const onConsent = () => {
      if (readConsent()?.analytics) {
        startAnalytics();
        if (!reported.current) pageEvents(); // the page being read right now
        reported.current = true;
      } else stopAnalytics();
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.<HTMLElement>("a[href]");
      const event = link && clickEvent(link);
      if (event) track(...event);
    };
    window.addEventListener(CONSENT_EVENT, onConsent);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener(CONSENT_EVENT, onConsent);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  useEffect(() => {
    startAnalytics();
    // The new page's <title> is set just after navigation.
    reported.current = false;
    const t = setTimeout(() => {
      if (reported.current || !analyticsAllowed()) return;
      reported.current = true;
      pageEvents();
    }, 300);
    return () => clearTimeout(t);
  }, [path]);

  return null;
}
