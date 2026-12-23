import { test as base, expect, type Page } from "@playwright/test";

export type Problems = {
  console: string[];
  pageErrors: string[];
  failedRequests: string[];
  /** Mark an expected error (e.g. the 404 response on the not-found test) as allowed. */
  allow: (pattern: RegExp) => void;
};

/**
 * Every test gets a `problems` collector and FAILS automatically if the page logged
 * a console error, threw an uncaught exception, or a same-origin request failed (network error or HTTP ≥ 400).
 * Tests that expect an error (e.g. the 404 page) call `problems.allow(...)` with a matcher.
 */
export const test = base.extend<{
  problems: Problems;
  consent: "none" | "necessary" | "all";
}>({
  consent: ["necessary", { option: true }],

  // Pre-set the cookie choice so the banner doesn't cover the page; the banner itself has its own tests.
  context: async ({ context, consent, baseURL }, use) => {
    if (consent !== "none") {
      const value = { v: 1, analytics: consent === "all", ts: Date.now() };
      await context.addCookies([{ name: "consent", value: encodeURIComponent(JSON.stringify(value)), url: baseURL! }]);
    }
    await use(context);
  },

  problems: [
    async ({ page, baseURL }, use, testInfo) => {
      const allowed: RegExp[] = [];
      const problems: Problems = { console: [], pageErrors: [], failedRequests: [], allow: (p) => allowed.push(p) };
      const origin = new URL(baseURL!).origin;
      page.on("console", (m) => m.type() === "error" && problems.console.push(m.text()));
      page.on("pageerror", (e) => problems.pageErrors.push(e.message));
      page.on("requestfailed", (r) => {
        const err = r.failure()?.errorText ?? "";
        // Navigations cancelled by the test itself are not site errors.
        if (r.url().startsWith(origin) && !/ERR_ABORTED|NS_BINDING_ABORTED/.test(err)) problems.failedRequests.push(`${err} ${r.url()}`);
      });
      page.on("response", (r) => {
        if (r.url().startsWith(origin) && r.status() >= 400) problems.failedRequests.push(`${r.status()} ${r.url()}`);
      });
      await use(problems);

      const keep = (s: string) => !allowed.some((p) => p.test(s));
      const found = [
        ...problems.console.filter(keep).map((s) => `console: ${s}`),
        ...problems.pageErrors.filter(keep).map((s) => `pageerror: ${s}`),
        ...problems.failedRequests.filter(keep).map((s) => `network: ${s}`),
      ];
      if (found.length) await testInfo.attach("browser-problems", { body: found.join("\n"), contentType: "text/plain" });
      expect(found, "browser console / network problems").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Fails if anything sticks out past the right edge (a classic mobile layout bug). */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const offenders: string[] = [];
    document.querySelectorAll("body *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      // Elements inside a horizontal scroller (or the marquee) are allowed to extend.
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.overflowX !== "visible") return;
      }
      if (r.right > w + 1) offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} → ${Math.round(r.right)}px`);
    });
    return { scroll: document.documentElement.scrollWidth, w, offenders: offenders.slice(0, 5) };
  });
  expect(overflow.scroll, `page wider than viewport: ${overflow.offenders.join("; ")}`).toBeLessThanOrEqual(overflow.w);
}

/** Turns off entrance animations so screenshots and clicks are stable. */
export async function settle(page: Page) {
  await page.addStyleTag({ content: "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important}" });
  // A transition that has already started keeps its old duration: let it end, or colours are measured halfway.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished)));
}
