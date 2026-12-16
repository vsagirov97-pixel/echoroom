import { test, expect, settle } from "./fixtures";
import ru from "@/messages/ru.json";

test.use({ consent: "none" });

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
  await page.goto("/en");
  await page.getByRole("dialog").getByRole("button", { name: /accept/i }).click();
  expect(JSON.parse(decodeURIComponent((await cookieValue(page))!))).toMatchObject({ analytics: true });
});

test("settings can be reopened from the footer and saved", async ({ page }) => {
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

test("no analytics requests are made before consent", async ({ page }) => {
  const thirdParty: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) thirdParty.push(r.url());
  });
  await page.goto("/ru");
  await page.waitForLoadState("networkidle");
  expect(thirdParty).toEqual([]);
});
