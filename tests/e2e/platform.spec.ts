import { test, expect } from "./fixtures";

test("health check reports app and database", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "server-level check, once");
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ ok: true, db: "up" });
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
