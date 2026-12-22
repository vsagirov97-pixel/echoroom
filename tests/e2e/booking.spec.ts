import { test, expect, settle, expectNoHorizontalOverflow } from "./fixtures";
import type { Page } from "@playwright/test";
import { localizedPath } from "@/i18n/config";
import { createBookingViaApi } from "./api";
import { waitForMail } from "./mailbox";
import ru from "@/messages/ru.json";

const t = ru.booking;
const next = (page: Page) => page.getByRole("button", { name: t.next, exact: true }).click();
/** Text-like input by its visible label (radios/checkboxes with the same words are excluded). */
const field = (page: Page, label: string) =>
  page
    .getByLabel(new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`))
    .and(page.locator("input:not([type=radio]):not([type=checkbox]), textarea"));
const choose = (page: Page, group: string, option: string) =>
  page.getByRole("group", { name: group }).getByText(option, { exact: true }).click();

/** Phones fold the services by section; wider screens show them all at once. */
async function openSection(page: Page, name: string) {
  const toggle = page.getByRole("button", { name, exact: true });
  if (await toggle.isVisible()) await toggle.click();
}

/** The server rejects forms filled in under 3 s as bots; Playwright is faster than any human, so wait like one. */
async function submitLikeAHuman(page: Page, openedAt: number) {
  const wait = 3500 - (Date.now() - openedAt);
  if (wait > 0) await page.waitForTimeout(wait);
  await page.getByRole("button", { name: t.submit }).click();
}

async function fillContacts(page: Page) {
  await expect(page.getByRole("heading", { name: t.contactsTitle })).toBeVisible();
  await field(page, t.fields.name).fill("Тест Тестов");
  await field(page, t.fields.email).fill("test@example.com");
  await choose(page, t.fields.preferredContact, t.contactMethods.email);
  await page.getByRole("checkbox", { name: t.fields.consent.slice(0, 20) }).check();
}

test("vocal session: service → task → date/time → contacts → review", async ({ page }, info) => {
  await page.goto(localizedPath("ru", "booking"));
  const openedAt = Date.now();
  await settle(page);

  // Step 1: nothing chosen → validation error, then pick a calendar service.
  await next(page);
  await expect(page.locator("main").getByRole("alert")).toHaveText(t.required);
  await openSection(page, "Запись вокала");
  await page.getByRole("radio", { name: "Запись вокала под готовый минус" }).check();
  await next(page);

  // Step 2: required fields are enforced.
  await expect(page.getByRole("heading", { name: new RegExp(t.taskTitle) })).toBeVisible();
  await next(page);
  await expect(page.locator("main").getByRole("alert").first()).toBeVisible();
  await field(page, t.fields.task).fill("Записать вокал на свою песню");
  await choose(page, t.fields.hasBackingTrack, t.no);
  // Conditional question appears only when there is no backing track.
  await expect(page.getByRole("group", { name: t.fields.needsArrangement })).toBeVisible();
  await choose(page, t.fields.needsArrangement, t.notSure);
  await choose(page, t.fields.needsProcessing, t.yes);
  await next(page);

  // Step 3: Riga time zone, choose duration, first day with free slots, a slot.
  await expect(page.getByText(t.timezone)).toBeVisible();
  await next(page);
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: `2 ${t.hours}` }).click();
  await expect(page.getByRole("button", { name: `2 ${t.hours}` })).toHaveAttribute("aria-pressed", "true");
  const days = page.getByRole("group", { name: t.chooseDate }).getByRole("button");
  await expect(days.first()).toBeVisible(); // free days arrive from the server
  expect(await days.count()).toBeGreaterThan(5);
  // Each viewport books on its own day so parallel runs don't compete for one slot.
  // Not the very first day: it can drop out of the list while the test runs (24 h minimum notice).
  const offset = { desktop: 1, tablet: 3, mobile: 5 }[info.project.name] ?? 1;
  let picked = "";
  for (let i = offset; i < offset + 6 && !picked; i++) {
    // The strip can refresh (a day drops out as time passes), so follow the chosen day by its label, not its position.
    const label = (await days.nth(i).getAttribute("aria-label"))!;
    await days.nth(i).click();
    await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("group", { name: t.chooseTime }).getByText(t.loadingSlots)).toHaveCount(0);
    const slot = page.getByRole("group", { name: t.chooseTime }).getByRole("button").first();
    if (await slot.isVisible()) {
      picked = (await slot.textContent())!;
      await slot.click();
      await expect(slot).toHaveAttribute("aria-pressed", "true");
    }
  }
  expect(picked, "a free slot within the first days").toMatch(/^\d{2}:\d{2}$/);
  await expectNoHorizontalOverflow(page);
  await next(page);

  // Step 4: contacts. Phone becomes required when preferred contact is phone.
  await field(page, t.fields.name).fill("Тест Тестов");
  await field(page, t.fields.email).fill("test@example.com");
  await choose(page, t.fields.preferredContact, t.contactMethods.phone);
  await page.getByRole("checkbox", { name: t.fields.consent.slice(0, 20) }).check();
  await next(page);
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await field(page, t.fields.phone).fill("+371 20000000");
  // Honeypot stays hidden from people.
  await expect(page.locator('input[name="website"]')).not.toBeInViewport();
  await next(page);

  // Step 5: review shows what was entered, including the chosen time.
  await expect(page.getByRole("heading", { name: t.reviewTitle })).toBeVisible();
  const summary = page.locator("dl");
  await expect(summary).toContainText("Запись вокала под готовый минус");
  await expect(summary).toContainText(picked);
  await expect(summary).toContainText("2 ч");
  await expect(summary).toContainText("test@example.com");
  await expect(summary).toContainText("+371 20000000");

  // Back keeps the data.
  await page.getByRole("button", { name: t.back }).click();
  await expect(field(page, t.fields.phone)).toHaveValue("+371 20000000");
  await next(page);

  // Real submit: the request is stored and the visitor gets a number, not a confirmation.
  await submitLikeAHuman(page, openedAt);
  await expect(page.getByRole("heading", { name: t.successTitle })).toBeVisible();
  await expect(page.getByTestId("booking-ref")).toHaveText(/^ER-\d{4}-\d{4}$/);
  const ref = (await page.getByTestId("booking-ref").textContent())!;
  // Client copy and owner notification are actually delivered (local SMTP sink).
  const mail = await waitForMail((m) => m.to.includes("test@example.com") && m.subject === `Заявка ${ref} получена`);
  expect(mail.text).toContain("Это ещё не подтверждение");
  expect(mail.text).toContain(picked);
  await waitForMail((m) => m.to.includes("owner@example.com") && m.subject.includes(ref));

  await page.screenshot({ path: `test-results/screenshots/${info.project.name}/ru-booking-vocal-review.png`, fullPage: true });
});

test("full song production: project brief with stages, no calendar step", async ({ page }, info) => {
  await page.goto(localizedPath("ru", "booking", { query: { service: "full-production" } }));
  const openedAt = Date.now();
  await settle(page);
  // Deep link skips the service step and has 4 steps (no time step).
  await expect(page.getByRole("heading", { name: new RegExp(t.taskTitle) })).toBeVisible();
  await expect(page.getByRole("heading", { name: new RegExp(t.taskTitle) })).toContainText("Песня под ключ");

  await field(page, t.fields.task).fill("Песня на свадьбу друзей, есть идея припева");
  await field(page, t.fields.genre).fill("Поп");
  await field(page, t.fields.language).fill("Русский");
  await field(page, t.fields.mood).fill("Тёплая, лиричная");
  const stages = page.getByRole("group", { name: t.fields.stages }).getByRole("checkbox");
  expect(await stages.count()).toBe(11);
  await stages.nth(0).check();
  await stages.nth(4).check();
  await expect(stages.nth(4)).toBeChecked();
  await field(page, t.fields.budget).fill("обсудим");
  await next(page);

  await fillContacts(page);
  await next(page);
  await expect(page.getByRole("heading", { name: t.reviewTitle })).toBeVisible();
  await expect(page.locator("dl")).toContainText("Песня на свадьбу друзей");
  await submitLikeAHuman(page, openedAt);
  await expect(page.getByRole("heading", { name: t.successTitle })).toBeVisible();
  await expect(page.getByTestId("booking-ref")).toHaveText(/^ER-\d{4}-\d{4}$/);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: `test-results/screenshots/${info.project.name}/ru-booking-full-production-review.png`, fullPage: true });
});

test("mixing order: track count and files link validation", async ({ page }) => {
  await page.goto(localizedPath("ru", "booking", { query: { service: "mastering" } }));
  await settle(page);
  await field(page, t.fields.task).fill("Мастеринг сингла");
  await choose(page, t.fields.hasVocals, t.yes);
  await field(page, t.fields.trackCount).fill("1");
  await field(page, t.fields.filesLink).fill("not a link");
  await next(page);
  await expect(page.locator("main").getByRole("alert")).toHaveText(t.errLink);
  await field(page, t.fields.filesLink).fill("https://example.com/files");
  await next(page);
  await expect(page.getByRole("heading", { name: t.contactsTitle })).toBeVisible();
});

test("contacts: errors say what is wrong, not just that a field is required", async ({ page }) => {
  await page.goto(localizedPath("ru", "booking", { query: { service: "full-production" } }));
  await settle(page);
  await field(page, t.fields.task).fill("Проверка подсказок");
  await next(page);
  await field(page, t.fields.name).fill("Тест");
  await choose(page, t.fields.preferredContact, t.contactMethods.phone);
  await field(page, t.fields.phone).fill("12ab");
  await field(page, t.fields.email).fill("name@");
  await next(page);
  const alerts = page.locator("main").getByRole("alert");
  await expect(alerts).toHaveText([t.errPhone, t.errEmail, t.required]); // the last one is consent
  await field(page, t.fields.phone).fill("");
  await next(page);
  await expect(alerts).toHaveText([t.required, t.errEmail, t.required]);
});

test("no free days → the visitor is told so", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "same component on every screen");
  await page.route("**/api/availability*", (r) => r.fulfill({ json: { timezone: "Europe/Riga", allowedDurations: [60, 120], days: [], slots: [] } }));
  await page.goto(localizedPath("ru", "booking", { query: { service: "vocal-solo" } }));
  await settle(page);
  await field(page, t.fields.task).fill("Проверка");
  await choose(page, t.fields.hasBackingTrack, t.yes);
  await choose(page, t.fields.needsProcessing, t.no);
  await next(page);
  await expect(page.getByText(t.noDays)).toBeVisible();
});

test("phones: services are folded by section and the choice stays visible", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "sections are folded on phones only");
  await page.goto(localizedPath("ru", "booking"));
  await settle(page);
  const section = page.getByRole("button", { name: /^Запись вокала/ });
  const duet = page.getByRole("radio", { name: "Запись дуэта" });
  await expect(duet).toBeHidden();
  // Folded, the whole step from its title to "Next" is shorter than one screen.
  const top = (await page.getByRole("heading", { name: t.chooseService }).boundingBox())!;
  const bottom = (await page.getByRole("button", { name: t.next, exact: true }).boundingBox())!;
  expect(bottom.y + bottom.height - top.y).toBeLessThan(page.viewportSize()!.height);
  await section.click();
  await duet.check();
  await section.click();
  await expect(duet).toBeHidden();
  await expect(section).toContainText("Запись дуэта");
  await next(page);
  await expect(page.getByRole("heading", { name: new RegExp(t.taskTitle) })).toContainText("Запись дуэта");
});

test("booking works in Latvian and English too", async ({ page }) => {
  for (const [locale, heading] of [["lv", /./], ["en", /What would you like/i]] as const) {
    await page.goto(localizedPath(locale, "booking"));
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.getByRole("radio").filter({ visible: true }).first()).toBeVisible();
    if (locale === "en") await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(heading);
  }
});

test("slot taken while the visitor was filling the form → clear message, back to time step", async ({ page, request, problems }, info) => {
  test.skip(info.project.name !== "desktop", "race scenario checked once");
  problems.allow(/409/); // the conflict response is the expected outcome here
  await page.goto(localizedPath("ru", "booking", { query: { service: "vocal-solo" } }));
  const openedAt = Date.now();
  await settle(page);
  await field(page, t.fields.task).fill("Гонка за слот");
  await choose(page, t.fields.hasBackingTrack, t.yes);
  await choose(page, t.fields.needsProcessing, t.no);
  await next(page);

  const days = page.getByRole("group", { name: t.chooseDate }).getByRole("button");
  await expect(days.nth(15)).toBeVisible();
  // Capture exactly what the UI received for the chosen day, so the competing booking takes the same slot.
  const dayResponse = page.waitForResponse((r) => r.url().includes("/api/availability") && r.url().includes("date="));
  await days.nth(15).click();
  const shown = (await (await dayResponse).json()) as { slots: string[] };
  await expect(page.getByRole("group", { name: t.chooseTime }).getByText(t.loadingSlots)).toHaveCount(0);
  const slotBtn = page.getByRole("group", { name: t.chooseTime }).getByRole("button").first();
  const label = (await slotBtn.textContent())!;
  await slotBtn.click();
  await next(page);
  await fillContacts(page);
  await next(page);

  // Someone else books exactly this time via the API.
  const other = await createBookingViaApi(request, { serviceId: "vocal-solo", slot: shown.slots[0] });
  expect(other.status).toBe(201);

  await submitLikeAHuman(page, openedAt);
  await expect(page.locator("main").getByRole("alert").filter({ hasText: t.errorSlotTaken })).toBeVisible();
  await expect(page.getByText(t.timezone)).toBeVisible();
  // The taken time is no longer offered.
  await expect(page.getByRole("group", { name: t.chooseTime }).getByRole("button", { name: label, exact: true })).toHaveCount(0);
});

test("a bot-fast submit is refused with a visible message, nothing is stored", async ({ page, problems }, info) => {
  test.skip(info.project.name !== "desktop", "anti-spam checked once");
  problems.allow(/400/);
  await page.goto(localizedPath("ru", "booking", { query: { service: "full-production" } }));
  await field(page, t.fields.task).fill("Слишком быстро");
  await next(page);
  await fillContacts(page);
  await next(page);
  await page.getByRole("button", { name: t.submit }).click(); // well under 3 seconds
  await expect(page.locator("main").getByRole("alert")).toHaveText(t.errorGeneric);
  await expect(page.getByRole("heading", { name: t.successTitle })).toHaveCount(0);
});
