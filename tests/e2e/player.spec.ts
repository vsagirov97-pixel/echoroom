import { test, expect } from "./fixtures";
import { localizedPath } from "@/i18n/config";
import ru from "@/messages/ru.json";

// Player tests with real uploaded audio live in portfolio.spec.ts (they upload test files via the admin panel).
test("portfolio page renders the empty state or the player list, never a broken mix", async ({ page }) => {
  await page.goto(localizedPath("ru", "portfolio"));
  const players = page.locator("audio");
  if ((await players.count()) === 0) await expect(page.getByText(ru.portfolio.empty)).toBeVisible();
  else await expect(page.getByText(ru.portfolio.empty)).toHaveCount(0);
});
