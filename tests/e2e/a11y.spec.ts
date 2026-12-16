import AxeBuilder from "@axe-core/playwright";
import { test, expect, settle } from "./fixtures";
import { localizedPath, type RouteKey } from "@/i18n/config";

/** Automated WCAG 2.1 A/AA check (axe-core). Serious and critical violations fail the test. */
for (const route of ["home", "services", "pricing", "booking", "contact", "portfolio"] as RouteKey[]) {
  test(`a11y: ${route}`, async ({ page }, info) => {
    test.skip(info.project.name === "tablet", "desktop + mobile are enough for axe");
    await page.goto(localizedPath("ru", route));
    await settle(page);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    const report = serious.map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n  ")}`);
    expect(report, report.join("\n")).toEqual([]);
  });
}

test("a11y: admin login", async ({ page }, info) => {
  test.skip(info.project.name === "tablet", "desktop + mobile are enough for axe");
  await page.goto("/admin/login");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});
