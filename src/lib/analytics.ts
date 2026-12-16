/**
 * Consent-aware analytics facade. Events are only forwarded when the visitor has
 * accepted analytics cookies. The GA4 / Plausible loader is wired in stage 4;
 * until then (or without consent) calls are no-ops.
 */
import { readConsent } from "@/components/site/CookieConsent";

export type AnalyticsEvent =
  | "view_service"
  | "view_pricing"
  | "click_booking"
  | "booking_form_start"
  | "booking_submit_success"
  | "portfolio_play"
  | "click_messenger";

type Gtag = (cmd: "event", name: string, params?: Record<string, unknown>) => void;

export function track(event: AnalyticsEvent, params?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if (!readConsent()?.analytics) return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  gtag?.("event", event, params);
}
