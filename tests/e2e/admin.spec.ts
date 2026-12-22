import { test, expect, expectNoHorizontalOverflow } from "./fixtures";
import { adminLogin, createBookingViaApi, freeSlot } from "./api";
import { readMailbox, waitForMail } from "./mailbox";

test("admin pages require login", async ({ page }) => {
  for (const path of ["/admin", "/admin/bookings", "/admin/notifications", "/admin/bookings/whatever"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login$/);
  }
  await expect(page.getByRole("heading", { name: "Вход в админку" })).toBeVisible();
});

test("wrong password is rejected, repeated failures lock the account", async ({ page }, info) => {
  const email = `lock-${info.project.name}@example.com`;
  await page.goto("/admin/login");
  const attempt = async (password: string) => {
    await page.getByLabel("Пароль").fill(password);
    // Wait for the server's answer to THIS attempt before the next one.
    await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/admin/login")), page.getByRole("button", { name: "Войти" }).click()]);
    await expect(page.getByRole("button", { name: "Войти" })).toBeEnabled();
  };
  await page.getByLabel("Email").fill(email);
  for (let i = 0; i < 5; i++) {
    await attempt(`wrong-password-${i}`);
    await expect(page.locator("main").getByRole("alert")).toHaveText("Неверный email или пароль.");
    // The email stays filled in after a failed attempt.
    await expect(page.getByLabel("Email")).toHaveValue(email);
  }
  await attempt("whatever-else");
  await expect(page.locator("main").getByRole("alert")).toContainText("Слишком много неудачных попыток");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("owner confirms a session request; client gets the email in their language", async ({ page, request }, info) => {
  const { slot, slots } = await freeSlot(request, info.project.name, 4);
  const created = await createBookingViaApi(request, { serviceId: "vocal-backing-track", locale: "lv", slot, name: "Anna Bērziņa" });
  expect(created.status).toBe(201);
  const ref: string = created.body.ref;

  // Owner notification and client "received" email were really sent over SMTP.
  const ownerMail = await waitForMail((m) => m.to.includes("owner@example.com") && m.subject.includes(ref));
  expect(ownerMail.text).toContain("НЕ подтверждена автоматически");
  expect(ownerMail.text).toMatch(/\/admin\/bookings\/\w+/);
  const received = await waitForMail((m) => m.to.includes(created.email) && m.subject.includes(ref));
  expect(received.subject).toBe(`Pieteikums ${ref} saņemts`);

  await adminLogin(page);
  await expect(page.getByRole("link", { name: new RegExp(ref) })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("link", { name: new RegExp(ref) }).click();

  await expect(page.getByRole("heading", { name: `Заявка ${ref}` })).toBeVisible();
  await expect(page.getByText("Anna Bērziņa", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Позвонить" })).toHaveAttribute("href", "tel:+37120000001");
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: `test-results/screenshots/${info.project.name}/admin-booking.png`, fullPage: true });

  await page.getByLabel("Комментарий для клиента").fill("Ждём вас, вход со двора");
  await page.getByRole("button", { name: "Подтвердить" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Статус обновлён." })).toBeVisible();
  await expect(page.locator("h1").locator("..").getByText("Подтверждена")).toBeVisible();
  await expect(page.getByText("Новая → Подтверждена")).toBeVisible();
  await expect(page.getByText("клиент уведомлён")).toBeVisible();

  const confirmed = await waitForMail((m) => m.to.includes(created.email) && m.subject === `Pieteikums ${ref} apstiprināts`);
  expect(confirmed.text).toContain("Ждём вас, вход со двора");
  expect(confirmed.text).toContain("Rīgas laiks");

  // Confirmed → only "complete" or "cancel" remain.
  await expect(page.getByRole("button", { name: "Подтвердить" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Отметить завершённой" })).toBeVisible();

  // Moving a confirmed session: same time is refused, a free one is saved and mailed to the client.
  await page.getByRole("button", { name: "Перенести" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Время не изменилось");
  const last = new Date(slots[slots.length - 1]);
  const riga = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Riga" }).format(last);
  await page.getByLabel("Новое время", { exact: true }).fill(riga);
  await page.getByRole("button", { name: "Перенести" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Сессия перенесена." })).toBeVisible();
  await expect(page.getByText("Время изменено")).toBeVisible();
  const moved = await waitForMail((m) => m.to.includes(created.email) && m.subject === `Pieteikums ${ref}: jauns laiks`);
  expect(moved.text).toContain(riga);
});

test("unknown admin address and booking show the admin's own not-found page", async ({ page, problems }, info) => {
  test.skip(info.project.name !== "desktop", "same page on every screen");
  problems.allow(/404/);
  await adminLogin(page);
  for (const path of ["/admin/nope", "/admin/bookings/nope"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Ничего не найдено" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Заявки" })).toBeVisible();
  }
});

test("reject a project request without notifying; notes are saved", async ({ page, request }) => {
  const created = await createBookingViaApi(request, {
    serviceId: "full-production",
    answers: { task: "Песня под ключ на юбилей", genre: "Поп", stages: [0, 3, 6] },
  });
  expect(created.status).toBe(201);
  const ref: string = created.body.ref;

  await adminLogin(page);
  await page.getByRole("navigation", { name: "Админка" }).getByRole("link", { name: "Заявки", exact: true }).click();
  await page.getByRole("searchbox", { name: "Поиск" }).or(page.getByLabel("Поиск")).fill(ref);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: /^ER-/ })).toHaveCount(1); // table row or, on phones, a card
  await page.getByRole("link", { name: ref }).click();

  await expect(page.getByText("Песня под ключ на юбилей")).toBeVisible();
  await expect(page.getByText("Обсуждение идеи, Написание музыки, Запись вокала")).toBeVisible();

  await page.getByLabel("Внутренняя заметка").fill("Перезвонить после праздников");
  await page.getByRole("button", { name: "Сохранить заметку" }).click();
  await expect(page.getByText("Заметка сохранена.")).toBeVisible();

  await page.getByLabel("Уведомить клиента по email").uncheck();
  await page.getByRole("button", { name: "Отклонить" }).click();
  await expect(page.getByText("Новая → Отклонена")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Внутренняя заметка")).toHaveValue("Перезвонить после праздников");
  await expect(page.getByRole("button", { name: "Подтвердить" })).toHaveCount(0);
  // Give the outbox a moment, then make sure no rejection email was sent.
  await page.waitForTimeout(1500);
  expect(readMailbox().filter((m) => m.to.includes(created.email) && !m.subject.includes("получена"))).toEqual([]);
});

test("notifications page lists sent mail; logout ends the session", async ({ page }) => {
  await adminLogin(page);
  await page.getByRole("navigation", { name: "Админка" }).getByRole("link", { name: "Уведомления" }).click();
  await expect(page.getByText("Email: подключён")).toBeVisible();
  await expect(page.getByText("Отправлено").first()).toBeVisible();
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});
