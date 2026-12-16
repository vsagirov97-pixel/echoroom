import { test, expect, expectNoHorizontalOverflow, settle } from "./fixtures";
import { allPages } from "./routes";

/**
 * Smoke check of every public page × language × viewport:
 * loads with 200, correct <html lang>, exactly one visible h1, a real <title>,
 * nothing wider than the viewport, no console/network errors (fixture),
 * and a full-page screenshot attached to the report for visual review.
 */
for (const { locale, key, path } of allPages()) {
  test(`${locale} ${key} renders`, async ({ page }, info) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await settle(page);

    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page).toHaveTitle(/\S.*EchoRoom|EchoRoom/);
    await expect(page.locator("main#main")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Images must not be broken.
    const broken = await page.locator("img").evaluateAll((imgs) =>
      (imgs as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
    );
    expect(broken).toEqual([]);

    await page.waitForLoadState("networkidle");
    // Saved per viewport for visual review: test-results/screenshots/<desktop|tablet|mobile>/<locale>-<page>.png
    const shot = `test-results/screenshots/${info.project.name}/${locale}-${key}.png`;
    await page.screenshot({ path: shot, fullPage: true });
    await info.attach(`${info.project.name}-${locale}-${key}.png`, { path: shot, contentType: "image/png" });
  });
}
