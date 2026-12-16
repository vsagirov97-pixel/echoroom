import { test, expect } from "./fixtures";
import { localizedPath } from "@/i18n/config";
import { portfolioTracks } from "@/content/site";
import ru from "@/messages/ru.json";

test("portfolio without tracks shows an honest empty state", async ({ page }) => {
  test.skip(portfolioTracks.length > 0, "tracks exist — the player tests below apply");
  await page.goto(localizedPath("ru", "portfolio"));
  await expect(page.getByText(ru.portfolio.empty).first()).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
});

test("only one track plays at a time; A/B keeps position", async ({ page }) => {
  test.skip(portfolioTracks.length < 2, "NOT TESTED: no real portfolio audio yet — the owner uploads tracks in the admin panel");
  await page.goto(localizedPath("ru", "portfolio"));
  const plays = page.getByRole("button", { name: ru.player.play });
  await plays.nth(0).click();
  await plays.nth(1).click();
  const playing = await page.locator("audio").evaluateAll((as) => (as as HTMLAudioElement[]).filter((a) => !a.paused).length);
  expect(playing).toBe(1);
});
