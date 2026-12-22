import { readConsent } from "@/components/site/CookieConsent";
import { GA_ID } from "@/lib/ga";

/**
 * Consent-aware analytics. Nothing is loaded or sent until the visitor accepts analytics
 * cookies; without NEXT_PUBLIC_GA_ID every call is a no-op.
 */
export type AnalyticsEvent =
  | "view_service"
  | "view_pricing"
  | "click_booking"
  | "booking_form_start"
  | "booking_submit_success"
  | "portfolio_play"
  | "click_messenger"
  | "click_contact";

type W = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } & Record<`ga-disable-${string}`, boolean | undefined>;
const w = () => window as unknown as W;

export const analyticsAllowed = () => Boolean(GA_ID && readConsent()?.analytics);

export function track(event: AnalyticsEvent, params?: Record<string, unknown>) {
  if (typeof window === "undefined" || !analyticsAllowed()) return;
  w().gtag?.("event", event, params);
}

/** Loads GA4 once. Call only with consent. */
export function startAnalytics() {
  if (!analyticsAllowed()) return;
  w()[`ga-disable-${GA_ID}`] = false;
  if (w().gtag) return;
  const layer = (w().dataLayer ??= []);
  // gtag.js reads the `arguments` object itself, not an array.
  w().gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments);
  };
  w().gtag!("js", new Date());
  // No advertising features: visit statistics only. Page changes are reported by <Analytics>.
  w().gtag!("config", GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

/** Consent withdrawn: stop sending and remove the analytics cookies. */
export function stopAnalytics() {
  if (!GA_ID) return;
  w()[`ga-disable-${GA_ID}`] = true;
  const host = location.hostname;
  const domains = ["", ...host.split(".").map((_, i, a) => `; domain=.${a.slice(i).join(".")}`)];
  for (const c of document.cookie.split("; ")) {
    const name = c.split("=")[0];
    if (name === "_ga" || name.startsWith("_ga_")) for (const d of domains) document.cookie = `${name}=; path=/; max-age=0${d}`;
  }
}

export function trackPageView() {
  if (analyticsAllowed()) w().gtag?.("event", "page_view", { page_location: location.href, page_title: document.title });
}
