import { test, expect, settle } from "./fixtures";
import ru from "@/messages/ru.json";

test.use({ consent: "none" });
// The banner exists only when analytics is switched on; `npm run e2e` builds the site that way.
test.skip(!process.env.NEXT_PUBLIC_GA_ID, "built without NEXT_PUBLIC_GA_ID: no analytics, no banner");

const cookieValue = async (page: import("@playwright/test").Page) =>
  (await page.context().cookies()).find((c) => c.name === "consent")?.value;

test("banner appears on first visit and 'necessary only' stores a refusal", async ({ page }) => {
  await page.goto("/ru");
  await settle(page);
  const banner = page.getByRole("dialog", { name: ru.cookies.title });
  await expect(banner).toBeVisible();
  await banner.getByRole("button", { name: ru.cookies.rejectAll }).click();
  await expect(banner).toBeHidden();
  expect(JSON.parse(decodeURIComponent((await cookieValue(page))!))).toMatchObject({ v: 1, analytics: false });

  await page.reload();
  await expect(page.getByRole("dialog", { name: ru.cookies.title })).toBeHidden();
});

test("'accept all' stores consent for analytics", async ({ page }) => {
  await fakeGoogle(page);
  await page.goto("/en");
  await page.getByRole("dialog").getByRole("button", { name: /accept/i }).click();
  expect(JSON.parse(decodeURIComponent((await cookieValue(page))!))).toMatchObject({ analytics: true });
});

test("settings can be reopened from the footer and saved", async ({ page }) => {
  await fakeGoogle(page);
  await page.goto("/ru");
  await settle(page);
  const banner = page.getByRole("dialog", { name: ru.cookies.title });
  await banner.getByRole("button", { name: ru.cookies.customize }).click();
  const analytics = banner.getByRole("checkbox", { name: new RegExp(ru.cookies.analytics) });
  await expect(analytics).not.toBeChecked();
  await analytics.check();
  await banner.getByRole("button", { name: ru.cookies.save }).click();
  await expect(banner).toBeHidden();
  expect(JSON.parse(decodeURIComponent((await cookieValue(page))!))).toMatchObject({ analytics: true });

  await page.getByRole("button", { name: ru.footer.cookieSettings }).click();
  await expect(page.getByRole("dialog", { name: ru.cookies.title })).toBeVisible();
});

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

/** Stands in for Google: records what would be sent, nothing leaves the machine. */
async function fakeGoogle(page: import("@playwright/test").Page) {
  const scripts: string[] = [];
  await page.route(/googletagmanager\.com/, (r) => {
    scripts.push(r.request().url());
    return r.fulfill({ contentType: "text/javascript", body: "document.cookie='_ga=GA1.1.test; path=/';" });
  });
  const events = () =>
    page.evaluate(() => ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).map((a) => Array.from(a)).filter((a) => a[0] === "event").map((a) => a[1] as string));
  return { scripts, events };
}

test("no analytics requests are made before consent or after a refusal", async ({ page }) => {
  const thirdParty: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) thirdParty.push(r.url());
  });
  await page.goto("/ru");
  await page.waitForLoadState("networkidle");
  await page.getByRole("dialog").getByRole("button", { name: ru.cookies.rejectAll }).click();
  await page.goto("/ru/ceny");
  await page.waitForLoadState("networkidle");
  expect(thirdParty).toEqual([]);
});

test("after consent: analytics loads, page views and key clicks are reported; withdrawing stops it", async ({ page }) => {
  const g = await fakeGoogle(page);
  await page.goto("/ru");
  await settle(page);
  await page.getByRole("dialog").getByRole("button", { name: ru.cookies.acceptAll }).click();
  await expect.poll(() => g.scripts).toEqual([`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`]);
  await expect.poll(g.events).toEqual(["page_view"]);

  // Client-side navigation keeps the same document, so the queue keeps growing.
  await page.locator('footer a[href="/ru/ceny"]').click();
  await expect(page).toHaveURL(/\/ru\/ceny$/);
  await expect.poll(g.events).toEqual(["page_view", "page_view", "view_pricing"]);
  await page.locator('footer a[href="/ru/bronirovanie"]').click();
  await expect.poll(g.events).toContain("click_booking");

  await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === "_ga")).toBe(true);
  await page.getByRole("button", { name: ru.footer.cookieSettings }).click();
  const banner = page.getByRole("dialog", { name: ru.cookies.title });
  await banner.getByRole("checkbox", { name: new RegExp(ru.cookies.analytics) }).uncheck();
  await banner.getByRole("button", { name: ru.cookies.save }).click();
  expect((await page.context().cookies()).some((c) => c.name === "_ga")).toBe(false);
  const before = (await g.events()).length;
  await page.locator('footer a[href="/ru/ceny"]').click();
  await expect(page).toHaveURL(/\/ru\/ceny$/);
  await page.waitForTimeout(600); // longer than the page-view delay
  expect((await g.events()).length).toBe(before);
});
