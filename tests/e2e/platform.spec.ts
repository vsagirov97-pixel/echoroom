import { test, expect } from "./fixtures";

test("health check reports app and database", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "server-level check, once");
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ ok: true, db: "up" });
});

test("free times: odd parameters are refused before any work, answers may be cached by the CDN only", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "server-level check, once");
  for (const q of ["duration=60&x=1", "duration=60&duration=60", "duration=abc", "duration=060", "duration=60&date=soon", "duration=61"]) {
    expect((await request.get(`/api/availability?${q}`)).status(), q).toBe(400);
  }
  const res = await request.get("/api/availability?duration=60");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toBe("no-store");
});

test("security headers on pages", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "server-level check, once");
  const h = (await request.get("/ru")).headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("internal English URLs redirect to the localized ones (no loop)", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "server-level check, once");
  const res = await request.get("/ru/pricing", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers()["location"]).toMatch(/\/ru\/ceny$/);
  expect((await request.get("/ru/ceny", { maxRedirects: 0 })).status()).toBe(200);
});

test("cron and internal routes refuse calls without the secret", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "server-level check, once");
  for (const path of ["/api/cron/outbox", "/api/cron/retention", "/api/internal/revalidate"]) {
    expect((await request.post(path)).status(), path).toBe(401);
  }
  expect((await request.get("/api/admin/privacy/export?request=x")).status()).toBe(403);
});

test("a failed page shows a clear message in the visitor's language and a way out", async ({ page, problems }, info) => {
  test.skip(info.project.name !== "desktop", "same page on every screen");
  problems.allow(/./); // the failure is provoked on purpose
  // Break the browser side of the player page: rendering throws, the error page must take over.
  await page.addInitScript(() => {
    const original = Intl.DateTimeFormat;
    (window as unknown as { breakDates: () => void }).breakDates = () => {
      Intl.DateTimeFormat = function () {
        throw new Error("provoked by the test");
      } as unknown as typeof Intl.DateTimeFormat;
    };
    (window as unknown as { fixDates: () => void }).fixDates = () => {
      Intl.DateTimeFormat = original;
    };
  });
  await page.goto("/lv/rezervacija");
  await expect(page.getByRole("radio").filter({ visible: true }).first()).toBeVisible();
  await page.evaluate(() => (window as unknown as { breakDates: () => void }).breakDates());
  await page.getByRole("radio").filter({ visible: true }).first().dispatchEvent("click"); // re-render → throws
  await expect(page.getByRole("heading", { name: "Kaut kas nogāja greizi" })).toBeVisible();
  await expect(page.locator("header")).toBeVisible(); // navigation still works
  await page.evaluate(() => (window as unknown as { fixDates: () => void }).fixDates());
  await page.getByRole("button", { name: "Mēģināt vēlreiz" }).click();
  await expect(page.getByRole("radio").filter({ visible: true }).first()).toBeVisible();
});

test("link previews and icons exist", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "server-level check, once");
  const html = await (await request.get("/lv/cenas")).text();
  const og = /property="og:image" content="([^"]+)"/.exec(html)?.[1];
  expect(og).toBeTruthy();
  const img = await request.get(new URL(og!).pathname);
  expect(img.headers()["content-type"]).toBe("image/jpeg");
  expect(html).toContain('content="summary_large_image"');
  for (const rel of ["icon", "apple-touch-icon"]) {
    const href = new RegExp(`<link rel="${rel}" href="([^"]+)"`).exec(html)?.[1];
    expect((await request.get(href!)).status(), rel).toBe(200);
  }
});
