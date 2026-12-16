import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";

const offsets: Record<string, number> = { desktop: 0, tablet: 1, mobile: 2 };

/** Free slot on a day reserved for a given test + viewport, so parallel tests never collide. */
export async function freeSlot(request: APIRequestContext, project: string, lane: number) {
  const a = await (await request.get("/api/availability?duration=60")).json();
  const day = a.days[(lane * 3 + (offsets[project] ?? 0)) % a.days.length];
  const d = await (await request.get(`/api/availability?duration=60&date=${day}`)).json();
  expect(d.slots.length, `free slots on ${day}`).toBeGreaterThan(0);
  return { day, slot: d.slots[0] as string, slots: d.slots as string[] };
}

export async function createBookingViaApi(
  request: APIRequestContext,
  opts: { serviceId: string; locale?: "ru" | "lv" | "en"; slot?: string; answers?: Record<string, unknown>; email?: string; name?: string },
) {
  const email = opts.email ?? `api-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  const res = await request.post("/api/bookings", {
    data: {
      serviceId: opts.serviceId,
      locale: opts.locale ?? "ru",
      answers: opts.answers ?? { task: "Тестовая заявка", hasBackingTrack: "yes", needsProcessing: "no" },
      slot: opts.slot ? { start: opts.slot, durationMinutes: 60 } : undefined,
      contact: { name: opts.name ?? "Клиент Тестов", email, phone: "+371 20000001", preferredContact: "phone", consent: true },
      website: "",
      startedAt: Date.now() - 30_000,
    },
  });
  const body = await res.json();
  return { status: res.status(), body, email };
}

export async function adminLogin(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("e2e-admin@example.com");
  await page.getByLabel("Пароль").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}
