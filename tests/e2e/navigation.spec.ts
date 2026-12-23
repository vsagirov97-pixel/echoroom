import { test, expect, settle } from "./fixtures";
import { localizedPath } from "@/i18n/config";
import ru from "@/messages/ru.json";

const isDesktop = (name: string) => name === "desktop";

test("header navigation goes to every section and marks it current", async ({ page }, info) => {
  test.skip(!isDesktop(info.project.name), "desktop header; mobile menu is tested separately");
  await page.goto("/ru");
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const route of ["services", "pricing", "portfolio", "about", "contact"] as const) {
    await nav.getByRole("link", { name: ru.nav[route], exact: true }).click();
    await expect(page).toHaveURL(localizedPath("ru", route));
    await expect(nav.getByRole("link", { name: ru.nav[route], exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("h1:visible")).toHaveCount(1);
  }
  await page.getByRole("link", { name: "EchoRoom" }).first().click();
  await expect(page).toHaveURL("/ru");
});

test("booking button in the bar on wide screens; nothing sticks to the bottom on phones", async ({ page }, info) => {
  await page.goto("/ru");
  await settle(page);
  const book = page.getByRole("link", { name: ru.nav.book, exact: true }).filter({ visible: true });
  await expect(book.and(page.locator("header a"))).toHaveCount(info.project.name === "mobile" ? 0 : 1);
  await expect(book.and(page.locator(".fixed.bottom-0 a"))).toHaveCount(0);
  // Phones keep the large button on the first screen.
  await expect(page.locator("main").getByRole("link", { name: ru.hero.primary }).first()).toBeInViewport();
});

test("the footer reaches the bottom of a tall screen on a short page", async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 2600 });
  await page.goto(localizedPath("ru", "contact"));
  const box = (await page.locator("footer").boundingBox())!;
  expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(2600);
});

test("mobile menu opens, navigates, closes on Escape", async ({ page }, info) => {
  test.skip(isDesktop(info.project.name), "menu button only exists below lg");
  await page.goto("/ru");
  await settle(page);
  const toggle = page.getByRole("button", { name: ru.nav.menu });
  await toggle.click();
  const menu = page.locator("#mobile-menu");
  await expect(menu).toBeVisible();
  await expect(page.getByRole("button", { name: ru.nav.close })).toHaveAttribute("aria-expanded", "true");
  // The sheet covers the whole screen below the header: its last control is on screen, not cut off.
  const box = (await menu.boundingBox())!;
  expect(box.y + box.height).toBeGreaterThanOrEqual(page.viewportSize()!.height - 1);
  await expect(menu.getByRole("link", { name: ru.nav.contact, exact: true })).toBeInViewport({ ratio: 1 });
  await expect(menu.getByRole("link", { name: ru.nav.book, exact: true })).toBeInViewport();
  // Page behind must not scroll while the menu is open.
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  await toggle.click();
  await menu.getByRole("link", { name: ru.nav.pricing, exact: true }).click();
  await expect(page).toHaveURL(localizedPath("ru", "pricing"));
  await expect(menu).toBeHidden();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("language list is dark on light over the home photograph", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "phones and tablets use the menu");
  await page.goto("/ru");
  const header = page.locator("header");
  await header.getByRole("button", { name: new RegExp(`^${ru.nav.language}`) }).click();
  await expect(header.getByRole("link", { name: /Русский/ })).toHaveCSS("color", "rgb(28, 25, 23)");
  await expect(header.getByRole("link", { name: /Latviešu/ })).toHaveCSS("color", "rgb(74, 67, 61)");
});

test("language switcher keeps the current page and translates the slug", async ({ page }, info) => {
  await page.goto(localizedPath("ru", "pricing"));
  await settle(page);
  if (isDesktop(info.project.name)) {
    await page.locator("header").getByRole("button", { name: new RegExp(`^${ru.nav.language}`) }).click();
    await page.locator("header").getByRole("link", { name: /Latviešu/ }).click();
  } else {
    await page.getByRole("button", { name: ru.nav.menu }).click();
    await page.locator("#mobile-menu").getByRole("group", { name: ru.nav.language }).getByRole("link", { name: "lv" }).click();
  }
  await expect(page).toHaveURL(localizedPath("lv", "pricing"));
  await expect(page.locator("html")).toHaveAttribute("lang", "lv");
});

test("root redirects to a language", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(ru|lv|en)$/);
});

test("unknown page shows the localized 404", async ({ page, problems }) => {
  problems.allow(/404/);
  const res = await page.goto("/ru/net-takoj-stranicy");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: ru.notFound.title })).toBeVisible();
  await page.getByRole("link", { name: ru.notFound.home }).click();
  await expect(page).toHaveURL("/ru");
});

test("every internal link on the home page and footer resolves", async ({ page, request }, info) => {
  test.skip(!isDesktop(info.project.name), "link targets are the same on every viewport");
  for (const locale of ["ru", "lv", "en"]) {
    await page.goto(`/${locale}`);
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!.split("#")[0]))]);
    expect(hrefs.length).toBeGreaterThan(15);
    for (const href of hrefs) {
      const res = await request.get(href);
      expect(res.status(), href).toBe(200);
    }
  }
});

test("home CTAs lead to booking with the right service", async ({ page }) => {
  await page.goto("/ru");
  await page.getByRole("link", { name: ru.hero.primary }).first().click();
  await expect(page).toHaveURL(localizedPath("ru", "booking"));
  await expect(page.getByRole("heading", { name: ru.booking.chooseService })).toBeVisible();

  await page.goto("/ru");
  await page.getByRole("link", { name: ru.common.discussProject }).first().click();
  await expect(page).toHaveURL(/service=full-production/);
  await expect(page.getByRole("heading", { name: new RegExp(ru.booking.taskTitle) })).toBeVisible();
});

test("a click during hydration does not make React re-render the page", async ({ page }) => {
  // Clicks the CTA the moment the router can handle it, while other parts are still hydrating.
  // The `problems` fixture fails the test on a hydration error.
  for (let i = 0; i < 6; i++) {
    await page.goto("/ru", { waitUntil: "commit" });
    await page.getByRole("link", { name: ru.hero.primary }).first().click();
    await expect(page).toHaveURL(localizedPath("ru", "booking"));
    await expect(page.getByRole("heading", { name: ru.booking.chooseService })).toBeVisible();
  }
});

test("the before/after vocal diagram moves with the keyboard and the pointer", async ({ page }) => {
  await page.goto("/ru");
  const slider = page.getByRole("slider", { name: "Сравнить вокал до и после обработки" });
  await expect(slider).toHaveValue("50");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("51");
  const box = (await slider.boundingBox())!;
  await slider.click({ position: { x: box.width * 0.2, y: box.height / 2 } });
  expect(Number(await slider.inputValue())).toBeLessThan(30);
});
