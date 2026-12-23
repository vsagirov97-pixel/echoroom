import { hash } from "@node-rs/argon2";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, expectNoHorizontalOverflow, settle } from "./fixtures";
import type { Page } from "@playwright/test";
import { adminLogin, createBookingViaApi } from "./api";
import { restore, snapshot, withDb } from "./db";
import { makeWav, pngCover } from "./media-files";
import { waitForMail } from "./mailbox";
import { telegramCalls, waitForTelegram } from "./telegram";
import { readFileSync } from "node:fs";
import { categorySlug, localizedPath } from "@/i18n/config";
import ru from "@/messages/ru.json";

/**
 * Admin content management, checked on the public site in a real browser.
 * Runs serially after all other projects and restores every row it changes.
 */
test.describe.configure({ mode: "serial" });

let services: Record<string, unknown>[] = [];
let settings: Record<string, unknown>[] = [];
let schedule: Record<string, unknown>[] = [];
let privacy: Record<string, unknown>[] = [];

test.beforeAll(async () => {
  services = await snapshot("Service", "true");
  settings = await snapshot("SiteSettings", "id = 1");
  schedule = await snapshot("ScheduleSettings", "id = 1");
  privacy = await snapshot("PrivacySettings", "id = 1");
  await withDb(async (c) => {
    await c.query(`DELETE FROM "Service" WHERE id LIKE 'e2e-%'`);
    await c.query(`DELETE FROM "BlockedPeriod" WHERE reason LIKE 'e2e%'`);
    await c.query(`DELETE FROM "User" WHERE email = 'e2e-new@example.com'`);
    await c.query(
      `INSERT INTO "User" (id, email, name, "passwordHash", role) VALUES ('e2e-editor', 'e2e-editor@example.com', 'E2E Editor', $1, 'EDITOR')
       ON CONFLICT (email) DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash", "isActive" = true`,
      [await hash(process.env.E2E_ADMIN_PASSWORD!)],
    );
  });
});

test.afterAll(async () => {
  // Safety net: whatever happened, put shared data back.
  await restore("Service", services);
  await restore("SiteSettings", settings);
  await restore("ScheduleSettings", schedule);
  await restore("PrivacySettings", privacy);
  await withDb(async (c) => {
    await c.query(`DELETE FROM "Service" WHERE id LIKE 'e2e-%'`);
    await c.query(`DELETE FROM "BlockedPeriod" WHERE reason LIKE 'e2e%'`);
    await c.query(`DELETE FROM "PortfolioItem" WHERE title LIKE 'E2E%'`);
    await c.query(`DELETE FROM "FaqItem" WHERE question->>'ru' LIKE 'E2E%'`);
    await c.query(`DELETE FROM "Testimonial" WHERE "authorName" LIKE 'E2E%'`);
    await c.query(`DELETE FROM "User" WHERE email = 'e2e-new@example.com'`);
    await c.query(`DELETE FROM "StudioPhoto" WHERE alt->>'ru' LIKE 'E2E%'`);
    await c.query(`DELETE FROM "EquipmentGroup" WHERE title->>'ru' LIKE 'E2E%'`);
  });
});

const saved = (page: Page) => expect(page.getByRole("status").filter({ hasText: "Сохранено" })).toBeVisible();

test("price change and 'preliminary' flag show up on the public site", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/services");
  await expect(page.getByText(/Цен с пометкой «предварительно»: \d+/)).toBeVisible();
  await page.getByRole("link", { name: /Запись вокала под готовый минус/ }).click();

  await page.getByLabel("Цена, €").fill("35");
  await page.getByLabel("Цена предварительная").uncheck();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await saved(page);

  await page.goto(localizedPath("ru", "pricing"));
  const row = page.getByRole("link", { name: /Запись вокала под готовый минус/ });
  await expect(row).toContainText(/35\s€/);
  // Home price preview: the new price is there; one note covers the prices that are still preliminary.
  await page.goto("/ru");
  const card = page.locator("div", { has: page.getByRole("heading", { name: "Запись вокала под готовый минус", level: 3 }) }).last();
  await expect(card).toContainText(/35\s€/);
  await expect(page.getByText(ru.pricing.draftNote).filter({ visible: true })).toBeVisible();

  // Validation: a non-numeric price is refused with a message.
  await page.goto("/admin/services/vocal-backing-track");
  await page.getByLabel("Цена, €").fill("тридцать");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Укажите цену числом");
  await expect(page.getByLabel("Цена, €")).toHaveValue("тридцать"); // input is kept after an error

  // Restore through the UI (also proves the change goes back to the site).
  await page.getByLabel("Цена, €").fill("30");
  await page.getByLabel("Цена предварительная").check();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await saved(page);
  await page.goto(localizedPath("ru", "pricing"));
  // All vocal formats cost the same again, so the price stands once, in the card's heading.
  const vocalCard = page.locator("div.card").filter({ has: page.getByRole("link", { name: /Запись вокала под готовый минус/ }) }).filter({ visible: true });
  await expect(vocalCard).toContainText(/30\s€/);
});

test("hiding a service removes it from the site and booking; the API refuses it", async ({ page, request }) => {
  await adminLogin(page);
  // Groups with several services are folded in the form until the visitor opens them.
  const openVocalGroup = async () => {
    await page.getByRole("button", { name: "Запись вокала" }).filter({ visible: true }).click();
    await expect(page.getByRole("radio", { name: "Запись сольного вокала" })).toBeVisible();
  };
  await page.goto("/admin/services/vocal-duet");
  await page.getByLabel("Показывать на сайте").uncheck();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await saved(page);

  await page.goto(localizedPath("ru", "services", { slug: categorySlug("vocal", "ru") }));
  await expect(page.getByText("Запись дуэта")).toHaveCount(0);
  await page.goto(localizedPath("ru", "booking"));
  await openVocalGroup();
  await expect(page.getByRole("radio", { name: "Запись дуэта" })).toHaveCount(0);
  const res = await createBookingViaApi(request, { serviceId: "vocal-duet" });
  expect(res.status).toBe(400);
  expect(res.body.error).toBe("unknown_service");

  await page.goto("/admin/services/vocal-duet");
  await page.getByLabel("Показывать на сайте").check();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await saved(page);
  await page.goto(localizedPath("ru", "booking"));
  await openVocalGroup();
  await expect(page.getByRole("radio", { name: "Запись дуэта" })).toBeVisible();
});

test("a new service can be created and appears in its category", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/services/new?category=lyrics");
  await page.getByLabel("Идентификатор (для ссылок)").fill("e2e-lyrics-edit");
  await page.getByLabel("Название (RU)").fill("Редактура текста песни");
  await page.getByLabel("Название (LV)").fill("Dziesmas teksta rediģēšana");
  await page.getByLabel("Название (EN)").fill("Lyrics editing");
  await page.getByLabel("Описание (RU)").fill("Правим рифмы и ритм вашего текста.");
  await page.getByRole("button", { name: "Создать услугу" }).click();
  await expect(page).toHaveURL(/\/admin\/services\/e2e-lyrics-edit\?saved=1/);
  await expect(page.getByText("Услуга создана.")).toBeVisible();

  // Same id again → refused.
  await page.goto("/admin/services/new?category=lyrics");
  await page.getByLabel("Идентификатор (для ссылок)").fill("e2e-lyrics-edit");
  await page.getByLabel("Название (RU)").fill("Дубль");
  await page.getByRole("button", { name: "Создать услугу" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("уже есть");

  await page.goto(localizedPath("en", "services", { slug: categorySlug("lyrics", "en") }));
  await expect(page.getByText("Lyrics editing")).toBeVisible();
  await page.goto(localizedPath("ru", "pricing"));
  await expect(page.getByText("Редактура текста песни")).toHaveCount(0); // individual price → not in the fixed-price list
});

test("contacts filled in admin appear on the site; clearing hides them again", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/settings");
  await page.getByLabel("Телефон").fill("abc");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Телефон");
  await expect(page.getByLabel("Телефон")).toHaveValue("abc");

  await page.getByLabel("Телефон").fill("+371 20 000 000");
  await page.getByLabel("Email").fill("studio@example.com");
  await page.getByLabel("Telegram (имя пользователя)").fill("@echoroom_test");
  await page.getByLabel("Адрес (RU)").fill("Рига, улица Тестовая 1");
  await page.getByLabel("Адрес (EN)").fill("Riga, Test street 1");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await saved(page);

  await page.goto(localizedPath("ru", "contact"));
  await expect(page.locator("main").getByText("Рига, улица Тестовая 1")).toBeVisible();
  await expect(page.locator("footer").getByRole("link", { name: "+371 20 000 000" })).toHaveAttribute("href", "tel:+37120000000");
  await expect(page.locator("footer").getByRole("link", { name: "Telegram" })).toHaveAttribute("href", "https://t.me/echoroom_test");
  // Visitors are told they can book in Telegram; no page speaks of a bot.
  for (const [l, text] of [["ru", "Вы можете записаться в нашем Telegram"], ["lv", "Varat pieteikties pie mums Telegram"], ["en", "You can book a session in our Telegram"]] as const) {
    await page.goto(localizedPath(l, "contact"));
    await expect(page.locator("main")).toContainText(text);
    for (const route of ["contact", "privacy"] as const) {
      await page.goto(localizedPath(l, route));
      expect(await page.locator("body").innerText()).not.toMatch(/(^|[^\p{L}_])(бот(а|у|ом|е)?|bot(am|u|s|ā)?)(?![\p{L}_])/iu);
    }
  }
  // The home page gets its contacts section, and questions go to the contacts page.
  await page.goto("/ru");
  await expect(page.getByRole("heading", { name: ru.home.contactsTitle })).toBeVisible();
  await expect(page.getByRole("link", { name: ru.home.finalSecondary })).toHaveAttribute("href", localizedPath("ru", "contact"));
  // Telegram is a button with the service's name; the account name is not shown.
  await expect(page.locator("main").getByRole("link", { name: "Telegram", exact: true })).toHaveAttribute("href", "https://t.me/echoroom_test");
  await expect(page.getByText("@echoroom_test")).toHaveCount(0);
  await page.goto("/en");
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.join("")).toContain('"telephone":"+371 20 000 000"');

  await page.goto("/admin/settings");
  for (const f of ["Телефон", "Email", "Telegram (имя пользователя)", "Адрес (RU)", "Адрес (EN)"]) await page.getByLabel(f).fill("");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await saved(page);
  await page.goto(localizedPath("ru", "contact"));
  await expect(page.getByText("Рига, улица Тестовая 1")).toHaveCount(0);
  await expect(page.locator("footer").getByRole("link", { name: "Telegram" })).toHaveCount(0);
  await expect(page.getByText(ru.contact.pending).first()).toBeVisible();
  await page.goto("/ru");
  await expect(page.getByRole("heading", { name: ru.home.contactsTitle })).toHaveCount(0);
  await expect(page.getByRole("link", { name: ru.home.finalSecondary })).toHaveAttribute("href", localizedPath("ru", "booking"));
});

test("schedule: a closed weekday and a blocked day disappear from booking", async ({ page, request }) => {
  const before = await (await request.get("/api/availability?duration=60")).json();
  const day: string = before.days[4];
  const weekday = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date(`${day}T12:00:00Z`).getUTCDay()];
  const dayLabel = { mon: "Понедельник", tue: "Вторник", wed: "Среда", thu: "Четверг", fri: "Пятница", sat: "Суббота", sun: "Воскресенье" }[weekday]!;

  await adminLogin(page);
  await page.goto("/admin/schedule");
  await page.getByLabel(dayLabel, { exact: true }).uncheck();
  await page.getByRole("button", { name: "Сохранить расписание" }).click();
  await expect(page.getByText("Расписание сохранено")).toBeVisible();
  const closed = await (await request.get("/api/availability?duration=60")).json();
  expect(closed.days).not.toContain(day);
  expect(closed.days.every((d: string) => ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date(`${d}T12:00:00Z`).getUTCDay()] !== weekday)).toBe(true);
  await page.getByLabel(dayLabel, { exact: true }).check();
  await page.getByRole("button", { name: "Сохранить расписание" }).click();
  await expect(page.getByText("Расписание сохранено")).toBeVisible();

  const other: string = before.days[6];
  await page.getByLabel("С (дата)").fill(other);
  await page.getByLabel("По (дата)").fill(other);
  await page.getByLabel("Причина (для себя)").fill("e2e отпуск");
  await page.getByRole("button", { name: "Заблокировать" }).click();
  await expect(page.getByText("e2e отпуск")).toBeVisible();
  const blocked = await (await request.get("/api/availability?duration=60")).json();
  expect(blocked.days).not.toContain(other);
  expect(blocked.days).toContain(day);
  // Visitors see free times only — never the reason.
  expect(JSON.stringify(blocked)).not.toContain("e2e");

  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Удалить блокировку/ }).first().click();
  await expect(page.getByText("e2e отпуск")).toHaveCount(0);
  expect((await (await request.get("/api/availability?duration=60")).json()).days).toContain(other);
});

test("portfolio: upload, rights gate, publish, players play one at a time, A/B keeps position", async ({ page, request, browser, problems }) => {
  problems.allow(/415/); // the rejected text file below
  await adminLogin(page);
  page.on("dialog", (d) => d.accept());

  // Wrong file type is refused with a clear message.
  await page.goto("/admin/portfolio/new");
  await expect(page.getByLabel("Аудио — готовая версия («После»): выбрать файл").filter({ visible: true })).toBeEnabled(); // interactive
  await page.getByLabel("Аудио — готовая версия («После»): выбрать файл").filter({ visible: true }).setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not audio at all") });
  await expect(page.getByRole("alert").filter({ hasText: "Неподдерживаемый формат" })).toBeVisible();

  // Work A with before/after + cover.
  await page.getByLabel("Название").filter({ visible: true }).fill("E2E Трек A");
  await page.getByLabel("Аудио — готовая версия («После»): выбрать файл").filter({ visible: true }).setInputFiles({ name: "after.wav", mimeType: "audio/wav", buffer: makeWav(440) });
  await expect(page.getByText("after.wav")).toBeVisible();
  await page.getByLabel("Аудио — исходная версия («До»), для сравнения: выбрать файл").filter({ visible: true }).setInputFiles({ name: "before.wav", mimeType: "audio/wav", buffer: makeWav(220) });
  await expect(page.getByText("before.wav")).toBeVisible();
  await page.getByLabel("Обложка: выбрать файл").filter({ visible: true }).setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: pngCover });
  await expect(page.getByText("cover.png")).toBeVisible();
  await page.getByLabel("Показывать на сайте").filter({ visible: true }).check();
  await page.getByRole("button", { name: "Добавить работу" }).filter({ visible: true }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("только после подтверждения прав");
  await expect(page.getByLabel("Название").filter({ visible: true })).toHaveValue("E2E Трек A");
  await expect(page.getByLabel("Показывать на сайте").filter({ visible: true })).toBeChecked();

  await page.getByLabel("Права на публикацию подтверждены").filter({ visible: true }).check();
  await page.getByRole("button", { name: "Добавить работу" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/admin\/portfolio\/\w+\?saved=1/);
  const afterUrl = await page.locator("audio").filter({ visible: true }).first().getAttribute("src");

  // Work B, saved as a draft first: its file is not public.
  await page.goto("/admin/portfolio/new");
  await expect(page.getByLabel("Аудио — готовая версия («После»): выбрать файл").filter({ visible: true })).toBeEnabled();
  await page.getByLabel("Название").filter({ visible: true }).fill("E2E Трек B");
  await page.getByLabel("Аудио — готовая версия («После»): выбрать файл").filter({ visible: true }).setInputFiles({ name: "b.wav", mimeType: "audio/wav", buffer: makeWav(660) });
  await expect(page.getByText("b.wav")).toBeVisible();
  await page.getByRole("button", { name: "Добавить работу" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/saved=1/);
  const draftUrl = (await page.locator("audio").filter({ visible: true }).first().getAttribute("src"))!;
  expect((await request.get(draftUrl)).status()).toBe(404); // anonymous request
  expect((await page.request.get(draftUrl)).status()).toBe(200); // signed-in admin
  await page.getByLabel("Права на публикацию подтверждены").filter({ visible: true }).check();
  await page.getByLabel("Показывать на сайте").filter({ visible: true }).check();
  await page.getByRole("button", { name: "Сохранить" }).filter({ visible: true }).click();
  await expect(page.getByText("Сохранено и опубликовано.")).toBeVisible();

  // Published audio supports HTTP Range (seeking).
  const ranged = await request.get(afterUrl!, { headers: { Range: "bytes=0-99" } });
  expect(ranged.status()).toBe(206);
  expect(ranged.headers()["content-range"]).toMatch(/^bytes 0-99\/\d+$/);

  // Public site, as a visitor.
  const visitor = await browser.newContext();
  const v = await visitor.newPage();
  await v.goto(localizedPath("ru", "portfolio"));
  await expect(v.getByText(ru.portfolio.empty)).toHaveCount(0);
  const playA = v.getByRole("button", { name: `${ru.player.play}: E2E Трек A` });
  const playB = v.getByRole("button", { name: `${ru.player.play}: E2E Трек B` });
  await expect(playA).toBeVisible();
  await expect(playB).toBeVisible();

  const state = () => v.locator("audio").evaluateAll((as) => (as as HTMLAudioElement[]).map((a) => ({ src: a.getAttribute("src"), paused: a.paused, t: a.currentTime })));
  await playA.click();
  await expect.poll(async () => (await state()).find((a) => a.src === afterUrl)?.t ?? 0, { timeout: 8000 }).toBeGreaterThan(1);
  await playB.click();
  await expect.poll(async () => (await state()).filter((a) => !a.paused).length).toBe(1);
  const playingNow = (await state()).find((a) => !a.paused)!;
  expect(playingNow.src).not.toBe(afterUrl);

  // A/B: start A again, switch to "До" — the before-version continues from the same second.
  await v.getByRole("button", { name: `${ru.player.play}: E2E Трек A` }).click();
  await expect.poll(async () => (await state()).find((a) => a.src === afterUrl)?.t ?? 0).toBeGreaterThan(1.5);
  const posBefore = (await state()).find((a) => a.src === afterUrl)!.t;
  await v.getByRole("radio", { name: ru.player.before }).first().click();
  await expect(v.getByRole("radio", { name: ru.player.before }).first()).toHaveAttribute("aria-checked", "true");
  const s2 = await state();
  const beforeTrack = s2.find((a) => !a.paused)!;
  expect(beforeTrack.src).not.toBe(afterUrl);
  expect(Math.abs(beforeTrack.t - posBefore)).toBeLessThan(0.75);
  expect(s2.filter((a) => !a.paused)).toHaveLength(1);
  // Player with real tracks: accessibility (incl. contrast of the A/B switch) and a settled screenshot.
  await settle(v);
  const { violations } = await new AxeBuilder({ page: v }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.filter((x) => x.impact === "serious" || x.impact === "critical").map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await v.screenshot({ path: "test-results/screenshots/desktop/ru-portfolio-with-tracks.png", fullPage: true });
  await v.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(v);
  await v.screenshot({ path: "test-results/screenshots/mobile/ru-portfolio-with-tracks.png", fullPage: true });
  await visitor.close();

  // Delete both works → the public page returns to the honest empty state.
  for (const title of ["E2E Трек A", "E2E Трек B"]) {
    await page.goto("/admin/portfolio");
    await page.getByRole("link", { name: new RegExp(title) }).click();
    await page.getByRole("button", { name: "Удалить работу" }).click();
    await expect(page).toHaveURL(/\/admin\/portfolio$/);
  }
  await page.goto(localizedPath("ru", "portfolio"));
  await expect(page.getByText(ru.portfolio.empty)).toBeVisible();
});

test("a long portfolio opens in portions", async ({ page, request }) => {
  const refreshSite = async () => expect((await request.post("/api/internal/revalidate", { headers: { authorization: "Bearer e2e-cron-secret-not-for-production" } })).ok()).toBe(true);
  const clean = () =>
    withDb(async (c) => {
      await c.query(`DELETE FROM "PortfolioItem" WHERE title LIKE 'E2E Длинный%'`);
      await c.query(`DELETE FROM "Media" WHERE id LIKE 'e2e-long-%'`);
    });
  await clean();
  try {
    await withDb(async (c) => {
      await c.query(`INSERT INTO "Media" (id, kind, "storageKey", "originalName", "mimeType", "sizeBytes") SELECT 'e2e-long-' || i, 'AUDIO', 'e2e-long/' || i, 'x.mp3', 'audio/mpeg', 1 FROM generate_series(1, 14) i`);
      await c.query(`INSERT INTO "PortfolioItem" (id, title, category, "audioId", "rightsConfirmed", "isPublished", "updatedAt") SELECT 'e2e-long-' || i, 'E2E Длинный ' || i, 'VOCAL', 'e2e-long-' || i, true, true, now() FROM generate_series(1, 14) i`);
    });
    await refreshSite();
    await page.goto(localizedPath("ru", "portfolio"));
    const works = page.getByText(/^E2E Длинный \d+$/);
    await expect(works).toHaveCount(12);
    await page.getByRole("button", { name: ru.portfolio.more }).click();
    await expect(works).toHaveCount(14);
    await expect(page.getByRole("button", { name: ru.portfolio.more })).toHaveCount(0);
  } finally {
    await clean();
    await refreshSite();
  }
});


test("FAQ: a new question appears in its languages and in search markup; hide and delete work", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/faq");
  await expect(page.getByRole("link", { name: /Нужен ли опыт пения/ })).toBeVisible();
  const seeded = await page.getByRole("listitem").count();
  expect(seeded).toBeGreaterThanOrEqual(7); // texts moved from the dictionaries

  await page.goto("/admin/faq/new");
  await page.getByLabel("Вопрос (RU)").fill("E2E Можно ли прийти с другом?");
  await page.getByLabel("Ответ (RU)").fill("Да, один гость может присутствовать на сессии.");
  await page.getByLabel("Вопрос (EN)").fill("E2E Can I bring a friend?");
  await page.getByRole("button", { name: "Добавить вопрос" }).click();
  // EN question without an answer → refused, typed text stays.
  await expect(page.locator("main").getByRole("alert")).toContainText("EN");
  await expect(page.getByLabel("Вопрос (EN)")).toHaveValue("E2E Can I bring a friend?");
  await page.getByLabel("Ответ (EN)").fill("Yes, one guest can join the session.");
  await page.getByLabel("Порядок").fill("1");
  await page.getByRole("button", { name: "Добавить вопрос" }).click();
  await expect(page).toHaveURL(/\/admin\/faq\/\w+\?saved=1/);

  await page.goto("/ru");
  const ruFaq = page.locator("details", { hasText: "E2E Можно ли прийти с другом?" });
  await expect(ruFaq).toBeVisible();
  await ruFaq.locator("summary").click();
  await expect(ruFaq.getByText("Да, один гость может присутствовать на сессии.")).toBeVisible();
  expect((await page.locator('script[type="application/ld+json"]').allTextContents()).join("")).toContain("E2E Можно ли прийти с другом?");
  await page.goto("/en");
  await expect(page.locator("details", { hasText: "E2E Can I bring a friend?" })).toBeVisible();
  await page.goto("/lv");
  await expect(page.getByText(/E2E/)).toHaveCount(0); // no Latvian text → not shown on the LV site

  await page.goto("/admin/faq");
  await page.getByRole("link", { name: /E2E Можно ли прийти с другом/ }).click();
  await expect(page.getByLabel("Вопрос (RU)").filter({ visible: true })).toHaveValue("E2E Можно ли прийти с другом?");
  await page.getByLabel("Показывать на сайте").filter({ visible: true }).uncheck();
  await page.getByRole("button", { name: "Сохранить" }).filter({ visible: true }).click();
  await saved(page);
  await page.goto("/ru");
  await expect(page.getByText("E2E Можно ли прийти с другом?")).toHaveCount(0);

  page.on("dialog", (d) => d.accept());
  await page.goto("/admin/faq");
  await page.getByRole("link", { name: /E2E Можно ли прийти с другом/ }).click();
  await page.getByRole("button", { name: "Удалить вопрос" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/admin\/faq$/);
  await expect(page.locator("main").getByRole("link", { name: /E2E/ }).filter({ visible: true })).toHaveCount(0);
});

test("reviews: no section without reviews, consent required, shown in the original language", async ({ page }) => {
  await page.goto("/ru");
  await expect(page.getByRole("heading", { name: ru.home.reviewsTitle })).toHaveCount(0);

  await adminLogin(page);
  await page.goto("/admin/testimonials/new");
  await page.getByLabel("Автор", { exact: true }).fill("E2E Līga");
  await page.getByLabel("Язык отзыва").selectOption("lv");
  await page.getByLabel("Текст", { exact: true }).fill("Ļoti patīkama atmosfēra un rūpīga attieksme.");
  await page.getByLabel("Показывать на сайте").check();
  await page.getByRole("button", { name: "Добавить отзыв" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("только с согласия автора");
  await expect(page.getByLabel("Текст", { exact: true })).toHaveValue("Ļoti patīkama atmosfēra un rūpīga attieksme.");

  await page.getByLabel("Автор согласен на публикацию").check();
  await page.getByRole("button", { name: "Добавить отзыв" }).click();
  await expect(page).toHaveURL(/\/admin\/testimonials\/\w+\?saved=1/);

  for (const locale of ["ru", "en"]) {
    await page.goto(`/${locale}`);
    const quote = page.locator("blockquote", { hasText: "Ļoti patīkama atmosfēra" });
    await expect(quote).toBeVisible();
    await expect(quote).toHaveAttribute("lang", "lv"); // not translated, marked as Latvian
    await expect(page.locator("figure", { has: quote }).getByText("E2E Līga")).toBeVisible();
  }
  await expectNoHorizontalOverflow(page);

  page.on("dialog", (d) => d.accept());
  await page.goto("/admin/testimonials");
  await page.getByRole("link", { name: /E2E Līga/ }).click();
  await page.getByRole("button", { name: "Удалить отзыв" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/admin\/testimonials$/);
  await page.goto("/ru");
  await expect(page.getByRole("heading", { name: ru.home.reviewsTitle })).toHaveCount(0);
});

test("owner manages users: create, sign-in, own password, revoke access, last-owner guard, audit", async ({ page, browser }) => {
  const pass1 = "first-password-1234";
  const pass2 = "second-password-5678";
  await adminLogin(page);
  await page.goto("/admin/users");
  const create = page.locator("form", { has: page.getByRole("button", { name: "Создать" }) });
  await create.getByLabel("Имя").fill("E2E Новый");
  await create.getByLabel("Email").fill("e2e-new@example.com");
  await create.getByLabel("Роль", { exact: true }).selectOption("EDITOR");
  await create.getByLabel("Пароль", { exact: true }).fill("short");
  await create.getByRole("button", { name: "Создать" }).click();
  // Browser blocks a too-short password (minLength) before it reaches the server.
  expect(await create.getByLabel("Пароль", { exact: true }).evaluate((el: HTMLInputElement) => el.validity.tooShort)).toBe(true);
  await create.getByLabel("Пароль", { exact: true }).fill(pass1);
  await create.getByRole("button", { name: "Создать" }).click();
  await expect(page.getByText("Пользователь e2e-new@example.com создан")).toBeVisible();

  // The new editor signs in and changes their password.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto("/admin/login");
  await p2.getByLabel("Email").fill("e2e-new@example.com");
  await p2.getByLabel("Пароль").fill(pass1);
  await p2.getByRole("button", { name: "Войти" }).click();
  await expect(p2).toHaveURL(/\/admin$/);
  await expect(p2.getByRole("navigation", { name: "Админка" }).getByRole("link", { name: "Пользователи" })).toHaveCount(0);
  await p2.goto("/admin/users");
  await expect(p2).toHaveURL(/error=forbidden/);
  await p2.goto("/admin/account");
  await p2.getByLabel("Текущий пароль").fill("wrong-password-000");
  await p2.getByLabel("Новый пароль", { exact: true }).fill(pass2);
  await p2.getByLabel("Новый пароль ещё раз").fill(pass2);
  await p2.getByRole("button", { name: "Сменить пароль" }).click();
  await expect(p2.locator("main").getByRole("alert")).toHaveText("Текущий пароль неверен.");
  await p2.getByLabel("Текущий пароль").fill(pass1);
  await p2.getByRole("button", { name: "Сменить пароль" }).click();
  await expect(p2.getByText("Пароль изменён.")).toBeVisible();

  // Owner revokes access → the editor's open session stops working at once.
  await page.reload();
  const row = page.locator("form", { hasText: "e2e-new@example.com" });
  await row.getByRole("checkbox", { name: "Доступ разрешён: e2e-new@example.com" }).uncheck();
  await row.getByRole("button", { name: "Сохранить" }).click();
  await expect(row.getByText("Сохранено.")).toBeVisible();
  await p2.goto("/admin/portfolio");
  await expect(p2).toHaveURL(/\/admin\/login$/);
  await p2.getByLabel("Email").fill("e2e-new@example.com");
  await p2.getByLabel("Пароль").fill(pass2);
  await p2.getByRole("button", { name: "Войти" }).click();
  await expect(p2.locator("main").getByRole("alert")).toHaveText("Неверный email или пароль.");
  await other.close();

  // The only owner cannot demote themselves.
  const mine = page.locator("form", { hasText: "(это вы)" });
  await mine.getByLabel(/^Роль: /).selectOption("ADMIN");
  await mine.getByRole("button", { name: "Сохранить" }).click();
  await expect(mine.getByRole("alert")).toHaveText("Нельзя убрать последнего активного владельца.");

  await page.getByRole("navigation", { name: "Админка" }).getByRole("link", { name: "Журнал" }).click();
  await expect(page.getByRole("cell", { name: "Создан пользователь" }).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "Изменён пользователь" }).first()).toBeVisible();
});

test("seeded equipment shows the owner's bundled photos until one is uploaded", async ({ page }) => {
  await page.goto("/ru");
  for (const name of ["Genelec 8040B", "Telefunken TF11 FET"]) {
    const img = page.getByRole("img", { name });
    await img.scrollIntoViewIfNeeded(); // cards load lazily below the fold
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  }
});

test("about + home: real photos, equipment with per-item photos, both hidden while empty", async ({ page }) => {
  // The seed lists the studio's real equipment; take it out through the admin (so caches update) and put it back at the end.
  const seededGroups = await snapshot("EquipmentGroup", "true");
  const seededItems = await snapshot("EquipmentItem", "true");
  try {
    await adminLogin(page);
    page.on("dialog", (d) => d.accept());
    await page.goto("/admin/about");
    for (let left = seededGroups.length; left > 0; left--) {
      await page.getByRole("button", { name: "Удалить группу 1" }).click();
      await expect(page.getByRole("button", { name: `Удалить группу ${left}` })).toHaveCount(0);
    }

    await page.goto(localizedPath("ru", "about"));
    await expect(page.getByRole("heading", { name: ru.about.galleryTitle, level: 2 })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: ru.about.equipmentTitle, level: 2 })).toHaveCount(0);
    await page.goto("/ru");
    await expect(page.getByRole("heading", { name: ru.home.equipmentTitle, level: 2 })).toHaveCount(0);
    // Until a studio photo is uploaded the hero shows the bundled microphone photo.
    const heroImg = page.getByRole("img", { name: ru.hero.imageAlt });
    await expect(heroImg).toBeVisible();
    expect(await heroImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);

    await page.goto("/admin/about");
    const add = page.locator("form", { has: page.getByRole("button", { name: "Добавить фото" }) });
    await expect(add.getByLabel("Фото: выбрать файл")).toBeEnabled();
    await add.getByRole("button", { name: "Добавить фото" }).click();
    await expect(add.getByRole("alert")).toContainText("Сначала загрузите фото");
    await add.getByLabel("Фото: выбрать файл").setInputFiles({ name: "room.png", mimeType: "image/png", buffer: pngCover });
    await expect(add.getByText("room.png")).toBeVisible();
    await add.getByLabel("Что на фото (RU)").fill("E2E Вокальная кабина");
    await add.getByLabel("Что на фото (EN)").fill("E2E Vocal booth");
    await add.getByRole("button", { name: "Добавить фото" }).click();
    await expect(add.getByText("Фото добавлено")).toBeVisible();

    const group = page.locator("form", { has: page.getByRole("button", { name: "Добавить группу" }) });
    await group.getByLabel("Название группы (RU)").fill("E2E Микрофоны");
    await group.getByLabel("Позиции (по одной в строке)").fill("E2E Тестовый микрофон 1\n\nE2E Тестовый микрофон 2  ");
    await group.getByRole("button", { name: "Добавить группу" }).click();
    await expect(group.getByText("Группа добавлена.")).toBeVisible();

    // Per-item photo: upload, save, and it survives a later edit of the group's list.
    await page.goto("/admin/about");
    const item1 = page.locator("form", { has: page.getByLabel("Фото: E2E Тестовый микрофон 1: выбрать файл") });
    await expect(item1.getByLabel("Фото: E2E Тестовый микрофон 1: выбрать файл")).toBeEnabled();
    await item1.getByLabel("Фото: E2E Тестовый микрофон 1: выбрать файл").setInputFiles({ name: "mic.png", mimeType: "image/png", buffer: pngCover });
    await expect(item1.getByText("mic.png")).toBeVisible();
    await item1.getByRole("button", { name: "Сохранить фото" }).click();
    await expect(item1.getByText("Фото сохранено и опубликовано.")).toBeVisible();
    await page.goto("/admin/about");
    await expect(page.getByLabel("Фото: E2E Тестовый микрофон 1: выбрать файл")).toBeEnabled(); // page is interactive
    await page.getByLabel("Позиции группы 1 (по одной в строке)").fill("E2E Тестовый микрофон 1\nE2E Тестовый микрофон 2\nE2E Тестовый микрофон 3");
    await page.getByLabel("Позиции группы 1 (по одной в строке)").locator("xpath=ancestor::form").getByRole("button", { name: "Сохранить" }).click();
    await saved(page);

    const cards = (p: Page) => p.getByRole("listitem").filter({ hasText: /E2E Тестовый микрофон \d$/ });
    await page.goto(localizedPath("ru", "about"));
    await expect(page.getByRole("img", { name: "E2E Вокальная кабина" })).toBeVisible();
    await expect(page.getByRole("heading", { name: ru.about.equipmentTitle, level: 2 })).toBeVisible();
    await expect(cards(page)).toHaveCount(3); // blank line dropped, spaces trimmed, new item added
    await expect(cards(page).first()).toContainText("E2E Микрофоны");
    await expect(page.getByRole("img", { name: "E2E Тестовый микрофон 1" })).toBeVisible(); // photo kept after the list edit
    await expect(page.getByRole("img", { name: "E2E Тестовый микрофон 2" })).toHaveCount(0); // no photo → icon card, no invented image
    await page.goto(localizedPath("en", "about"));
    await expect(page.getByRole("img", { name: "E2E Vocal booth" })).toBeVisible();
    await expect(cards(page).first()).toContainText("E2E Микрофоны"); // no EN title → Russian fallback
    await page.goto("/ru");
    await expect(page.getByRole("heading", { name: ru.home.equipmentTitle, level: 2 })).toBeVisible();
    await expect(cards(page)).toHaveCount(3);
    const micImg = page.getByRole("img", { name: "E2E Тестовый микрофон 1" });
    await expect(micImg).toBeVisible();
    expect(await micImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(page.getByRole("img", { name: "E2E Вокальная кабина" }).first()).toBeVisible(); // hero now shows the real photo
    await expect(page.getByRole("img", { name: ru.hero.imageAlt })).toHaveCount(0); // uploaded photo replaces the bundled one
    const loaded = await page.getByRole("img", { name: "E2E Вокальная кабина" }).first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0);
    expect(loaded).toBe(true);

    // Removing the photo of an item.
    await page.goto("/admin/about");
    const again = page.locator("form", { has: page.getByLabel("Фото: E2E Тестовый микрофон 1: выбрать файл") });
    await expect(again.getByLabel("Фото: E2E Тестовый микрофон 1: выбрать файл")).toBeEnabled();
    await again.getByRole("button", { name: "Убрать" }).click();
    await again.getByRole("button", { name: "Сохранить фото" }).click();
    await expect(again.getByText("Фото убрано.")).toBeVisible();
    await page.goto(localizedPath("ru", "about"));
    await expect(page.getByRole("img", { name: "E2E Тестовый микрофон 1" })).toHaveCount(0);

    await page.goto("/admin/about");
    await page.getByRole("button", { name: "Удалить фото 1" }).click();
    await expect(page.getByRole("button", { name: "Удалить фото 1" })).toHaveCount(0);
    await page.getByRole("button", { name: "Удалить группу 1" }).click();
    await expect(page.getByRole("button", { name: "Удалить группу 1" })).toHaveCount(0);
    await page.goto(localizedPath("ru", "about"));
    await expect(page.getByRole("heading", { name: ru.about.galleryTitle, level: 2 })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: ru.about.equipmentTitle, level: 2 })).toHaveCount(0);
  } finally {
    await withDb(async (c) => {
      await c.query(`DELETE FROM "EquipmentGroup" WHERE title->>'ru' LIKE 'E2E%'`);
      for (const g of seededGroups) await c.query(`INSERT INTO "EquipmentGroup" SELECT * FROM json_populate_record(NULL::"EquipmentGroup", $1::json) ON CONFLICT (id) DO NOTHING`, [JSON.stringify(g)]);
      for (const it of seededItems) await c.query(`INSERT INTO "EquipmentItem" SELECT * FROM json_populate_record(NULL::"EquipmentItem", $1::json) ON CONFLICT (id) DO NOTHING`, [JSON.stringify(it)]);
    });
  }
});

test("GDPR: request by email link, owner exports, anonymizes and closes it; client is told in their language", async ({ page, request, browser }) => {
  const email = `gdpr-${Date.now()}@example.com`;
  const booked = await createBookingViaApi(request, { serviceId: "lyrics", locale: "lv", email, answers: { task: "Dziesma draugam" } });
  expect(booked.status).toBe(201);
  const ref: string = booked.body.ref;

  // Visitor sends a deletion request from the Latvian site.
  const visitor = await browser.newContext();
  const v = await visitor.newPage();
  await v.goto(localizedPath("lv", "privacy"));
  await v.locator("main").getByRole("link", { name: "Personas datu pieprasījums" }).click();
  await expect(v).toHaveURL(localizedPath("lv", "dataRequest"));
  const opened = Date.now();
  await v.getByLabel("E-pasts, ko norādījāt pieteikumos").fill(email);
  await v.getByRole("radio", { name: "Dzēst manus datus" }).check();
  await v.waitForTimeout(Math.max(0, 2500 - (Date.now() - opened)));
  await v.getByRole("button", { name: "Nosūtīt pieprasījumu" }).click();
  await expect(v.getByRole("status")).toContainText("Pārbaudiet e-pastu");

  // Confirmation link from the real email; opening it alone confirms nothing.
  const verify = await waitForMail((m) => m.to.includes(email) && m.subject.startsWith("Apstipriniet"));
  const link = new URL(/https?:\/\/\S+/.exec(verify.text)![0]);
  await v.goto(link.pathname + link.search);
  await expect(v.getByRole("heading", { name: "Apstipriniet pieprasījumu" })).toBeVisible();
  await v.getByRole("button", { name: "Apstiprināt" }).click();
  await expect(v.getByRole("status")).toContainText("Pieprasījums apstiprināts");
  await v.reload();
  await v.getByRole("button", { name: "Apstiprināt" }).click();
  await expect(v.locator("main").getByRole("alert")).toContainText("jau ir apstiprināts");
  await v.goto(localizedPath("lv", "dataRequest", { query: { token: "not-a-real-token-123" } }));
  await v.getByRole("button", { name: "Apstiprināt" }).click();
  await expect(v.locator("main").getByRole("alert")).toContainText("nav derīga");
  await visitor.close();
  await waitForMail((m) => m.to.includes("owner@example.com") && m.subject.startsWith("GDPR-запрос") && m.text.includes(email));

  // Owner handles it.
  await adminLogin(page);
  page.on("dialog", (d) => d.accept());
  await page.goto("/admin");
  await expect(page.getByRole("link", { name: /Запросы о персональных данных ждут ответа: \d+/ })).toBeVisible();
  await page.goto("/admin/privacy");
  const card = page.locator("section", { hasText: email }).filter({ has: page.getByRole("link", { name: "Скачать данные (JSON)" }) }).last();
  await expect(card).toContainText("Удаление данных");
  await expect(card).toContainText("заявок с этим email: 1");
  const [download] = await Promise.all([page.waitForEvent("download"), card.getByRole("link", { name: "Скачать данные (JSON)" }).click()]);
  const exported = JSON.parse(readFileSync((await download.path())!, "utf8"));
  expect(exported.email).toBe(email);
  expect(exported.bookings.map((b: { number: string }) => b.number)).toEqual([ref]);

  await card.getByRole("button", { name: "Анонимизировать заявки (1)" }).click();
  await expect(card.getByText("заявок с этим email: 0")).toBeVisible();
  await card.getByLabel(`Комментарий: ${email}`).fill("Jūsu dati ir dzēsti.");
  await card.getByRole("button", { name: "Отметить выполненным" }).click();
  await expect(page.locator("section", { hasText: email }).getByText("Выполнен").first()).toBeVisible();
  const done = await waitForMail((m) => m.to.includes(email) && m.subject === "Jūsu pieprasījums par personas datiem ir izpildīts");
  expect(done.text).toContain("Jūsu dati ir dzēsti.");

  // The booking still exists for statistics, but without personal data.
  await page.goto(`/admin/bookings?q=${ref}`);
  await page.getByRole("link", { name: ref }).click();
  await expect(page.getByText(/Персональные данные анонимизированы/)).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
  await expect(page.getByText("Dziesma draugam")).toHaveCount(0);
});

test("GDPR: retention periods are off until the owner turns them on", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/privacy");
  const box = page.getByLabel("Автоматически анонимизировать старые заявки");
  await expect(box).not.toBeChecked();
  await page.getByLabel("Выполненные и подтверждённые, мес.").fill("0");
  await page.getByRole("button", { name: "Сохранить" }).click();
  // Browser-side min=1 blocks it; nothing changes.
  expect(await page.getByLabel("Выполненные и подтверждённые, мес.").evaluate((el: HTMLInputElement) => el.validity.rangeUnderflow)).toBe(true);
  await page.getByLabel("Выполненные и подтверждённые, мес.").fill("24");
  await box.check();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Автоочистка включена.")).toBeVisible();
  await page.getByRole("button", { name: "Запустить очистку сейчас" }).click();
  await expect(page.getByText(/Готово. Анонимизировано заявок: \d+/)).toBeVisible();
  await box.uncheck();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Автоочистка выключена.")).toBeVisible();
});

test("integrations: honest status without keys, test email really sent, Google connect refuses without keys", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/integrations");
  await expect(page.getByText("Почта настроена")).toBeVisible();
  await expect(page.getByText("Бот выключен")).toBeVisible();
  await expect(page.getByText("Не настроено на сервере")).toBeVisible();
  await expect(page.getByText(/\/api\/admin\/google\/callback/)).toBeVisible(); // redirect URI to register in Google
  await expect(page.getByRole("link", { name: "Подключить Google Calendar" })).toHaveCount(0);

  await page.getByRole("button", { name: "Отправить тестовое письмо" }).click();
  await expect(page.getByText("Отправлено на owner@example.com.")).toBeVisible();
  await waitForMail((m) => m.to.includes("owner@example.com") && m.subject === "EchoRoom: тестовое сообщение");

  // Direct call to the connect route without keys → back with a clear message, no redirect to Google.
  await page.goto("/api/admin/google/connect");
  await expect(page).toHaveURL(/\/admin\/integrations\?google=not_configured/);
  await expect(page.getByRole("status")).toHaveText("Сначала нужно задать ключи Google на сервере.");
});

test("telegram bot: switch on, link the owner, answer a client, pass a question and the reply", async ({ page, request, baseURL }) => {
  const OWNER = 99001;
  const CLIENT = 99002;
  await adminLogin(page);
  await page.goto("/admin/integrations");
  await page.getByRole("button", { name: "Включить бота" }).click();
  const link = page.getByRole("link", { name: "Открыть бота и нажать «Старт»" });
  await expect(link).toHaveAttribute("href", /^https:\/\/t\.me\/e2e_studio_bot\?start=[\w-]{32}$/);
  const code = new URL((await link.getAttribute("href"))!).searchParams.get("start");

  const hook = (await telegramCalls()).findLast((c) => c.method === "setWebhook")!.payload;
  expect(hook.url).toBe(`${baseURL}/api/telegram`);
  const deliver = async (update: object) =>
    expect((await request.post("/api/telegram", { data: update, headers: { "x-telegram-bot-api-secret-token": String(hook.secret_token) } })).status()).toBe(200);
  const message = (id: number, first_name: string, text: string, extra = {}) => ({
    message: { message_id: Math.floor(Math.random() * 1e6), chat: { id, type: "private" }, from: { first_name, language_code: "en" }, text, ...extra },
  });

  // Strangers can't pretend to be Telegram.
  expect((await request.post("/api/telegram", { data: message(OWNER, "X", `/start ${code}`) })).status()).toBe(401);

  await deliver(message(OWNER, "Владелец", `/start ${code}`));
  await waitForTelegram((c) => c.payload.chat_id === String(OWNER) && String(c.payload.text).includes("Готово"));
  await page.reload();
  await expect(page.getByText("Бот работает")).toBeVisible();
  await expect(page.getByRole("link", { name: "@e2e_studio_bot" })).toBeVisible();
  await page.getByRole("button", { name: "Отправить тестовое сообщение" }).click();
  await expect(page.getByText("Отправлено, проверьте Telegram.")).toBeVisible();

  await page.getByRole("button", { name: "Обновить картинку и описание" }).click();
  await expect(page.getByText("Готово: картинка и описание бота обновлены.")).toBeVisible();
  expect((await telegramCalls()).at(-1)!.method).toBe("setMyProfilePhoto");

  // A new request on the site reaches the owner's Telegram.
  const { body: created } = await createBookingViaApi(request, { serviceId: "lyrics" });
  await waitForTelegram((c) => c.payload.chat_id === String(OWNER) && String(c.payload.text).includes(created.ref) && JSON.stringify(c.payload.reply_markup).includes("/admin/bookings/"));

  // The client picks a language and sees the same prices as on the site.
  await deliver({ callback_query: { id: "1", data: "lang:lv", from: { first_name: "Anna" }, message: { message_id: 5, chat: { id: CLIENT, type: "private" } } } });
  await deliver({ callback_query: { id: "2", data: "prices", from: { first_name: "Anna" }, message: { message_id: 5, chat: { id: CLIENT, type: "private" } } } });
  const prices = await waitForTelegram((c) => c.method === "editMessageText" && c.payload.chat_id === String(CLIENT) && JSON.stringify(c.payload.reply_markup).includes("€"));
  expect(JSON.stringify(prices.payload.reply_markup)).toContain("cat:vocal");
  const banner = (prices.payload.link_preview_options as { url: string }).url;
  expect((await request.get(banner)).headers()["content-type"]).toBe("image/jpeg");
  await deliver({ callback_query: { id: "3", data: "cat:vocal", from: { first_name: "Anna" }, message: { message_id: 5, chat: { id: CLIENT, type: "private" } } } });
  await waitForTelegram((c) => c.payload.chat_id === String(CLIENT) && JSON.stringify(c.payload.reply_markup).includes(`bc:vocal`));

  // Books right in the chat; the owner confirms there and the client is told.
  const press = (id: number, data: string) => deliver({ callback_query: { id: "4", data, from: { first_name: "Anna" }, message: { message_id: 5, chat: { id, type: "private" } } } });
  await press(CLIENT, "bs:lyrics");
  await deliver(message(CLIENT, "Anna", "Teksts dziesmai"));
  await deliver(message(CLIENT, "Anna", "+371 20000000"));
  await press(CLIENT, "b:send");
  const viaBot = await withDb(async (c) => (await c.query(`SELECT "id", "publicRef" FROM "Booking" WHERE "telegramChatId" = $1 ORDER BY "createdAt" DESC`, [String(CLIENT)])).rows[0]);
  await waitForTelegram((c) => c.payload.chat_id === String(OWNER) && JSON.stringify(c.payload.reply_markup ?? "").includes(`o:ok:${viaBot.id}`));
  await press(OWNER, `o:yes:${viaBot.id}`);
  await waitForTelegram((c) => c.payload.chat_id === String(CLIENT) && String(c.payload.text).includes(`${viaBot.publicRef} apstiprināts`));
  await press(OWNER, `o:off:${viaBot.id}`);
  await waitForTelegram((c) => c.payload.chat_id === String(CLIENT) && String(c.payload.text).includes(`${viaBot.publicRef} atcelts`));
  await page.goto(`/admin/bookings/${viaBot.id}`);
  await expect(page.getByText("Telegram. Чтобы написать клиенту")).toBeVisible();
  await expect(page.getByText("mailto")).toHaveCount(0);
  await page.goto("/admin/integrations");

  // Question → owner; reply → client.
  await deliver(message(CLIENT, "Anna", "Vai var atnest savu mikrofonu?"));
  await waitForTelegram((c) => c.payload.chat_id === String(OWNER) && String(c.payload.text).includes("savu mikrofonu"));
  const relayId = await withDb(async (c) => (await c.query(`SELECT "messageId" FROM "TelegramRelay" WHERE "chatId" = $1 ORDER BY "createdAt" DESC`, [String(CLIENT)])).rows[0].messageId);
  await deliver(message(OWNER, "Владелец", "Jā, protams", { reply_to_message: { message_id: relayId } }));
  await waitForTelegram((c) => c.method === "copyMessage" && c.payload.chat_id === String(CLIENT));

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Выключить" }).click();
  await expect(page.getByText("Бот выключен")).toBeVisible();
  expect((await telegramCalls()).at(-1)!.method).toBe("deleteWebhook");
});

test("editor role can manage the portfolio but not prices or bookings", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("e2e-editor@example.com");
  await page.getByLabel("Пароль").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/portfolio");
  await expect(page.getByRole("heading", { name: "Портфолио" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Админка" }).getByRole("link")).toHaveText(["Обзор", "Портфолио", "О студии", "Отзывы", "FAQ"]);
  await page.goto("/admin/faq");
  await expect(page.getByRole("heading", { name: "Частые вопросы" })).toBeVisible();
  await page.goto("/admin/testimonials");
  await expect(page.getByRole("heading", { name: "Отзывы", level: 1 })).toBeVisible();
  for (const path of ["/admin/services", "/admin/settings", "/admin/schedule", "/admin/bookings", "/admin/notifications", "/admin/privacy", "/admin/integrations"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\?error=forbidden/);
    await expect(page.locator("main").getByRole("alert")).toHaveText("У вашей роли нет доступа к этому разделу.");
  }
});

test("admin menu: the open section is marked and in view on a phone, all sections in view on a laptop", async ({ page }) => {
  await adminLogin(page);
  const menu = page.getByRole("navigation", { name: "Админка" });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/admin/audit");
  await expect(menu.locator("[aria-current=page]")).toHaveText("Журнал");
  for (const link of await menu.getByRole("link").all()) await expect(link).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(menu.locator("[aria-current=page]")).toBeInViewport({ ratio: 1 });
});

test("admin content pages fit on a phone", async ({ page }) => {
  await adminLogin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/admin", "/admin/services", "/admin/services/vocal-solo", "/admin/schedule", "/admin/settings", "/admin/portfolio", "/admin/portfolio/new", "/admin/bookings", "/admin/faq", "/admin/faq/new", "/admin/testimonials", "/admin/testimonials/new", "/admin/users", "/admin/account", "/admin/audit", "/admin/about", "/admin/privacy", "/admin/integrations"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.screenshot({ path: `test-results/screenshots/mobile/admin${path.replaceAll("/", "-").replace("-admin", "") || "-home"}.png`, fullPage: true });
  }
});

