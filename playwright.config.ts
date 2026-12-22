import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build (`next build && next start`),
 * so they check what visitors actually get. Run with `npm run e2e`.
 * Three viewports: desktop, tablet, mobile. Chromium only (the browser installed here).
 */
const PORT = Number(process.env.E2E_PORT ?? 3200);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  // Removes earlier test bookings (emails @example.com) so every run starts clean.
  globalSetup: "./tests/e2e/global-setup.ts",
  outputDir: "test-results/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: [["list"], ["html", { outputFolder: "test-results/report", open: "never" }]],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL,
    trace: "off",
    screenshot: "only-on-failure",
    locale: "ru-RU",
    timezoneId: "Europe/Riga",
  },
  projects: [
    { name: "desktop", testIgnore: /content\.spec/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "tablet", testIgnore: /content\.spec/, use: { ...devices["Desktop Chrome"], viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: "mobile", testIgnore: /content\.spec/, use: { ...devices["Pixel 7"] } },
    // Admin content tests change shared data (prices, contacts, schedule, portfolio):
    // they run alone, after the others, one by one, and restore everything at the end.
    {
      name: "content",
      testMatch: /content\.spec/,
      dependencies: ["desktop", "tablet", "mobile"],
      fullyParallel: false,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // Same start sequence as production: server + page refresh from the database.
        command: `START_CMD="npx next start -p ${PORT}" PORT=${PORT} sh docker/entrypoint.sh`,
        url: `${baseURL}/api/health`,
        reuseExistingServer: !process.env.CI,
        // Server errors (e.g. failed background regeneration) show up in the test log.
        stdout: "pipe",
        stderr: "pipe",
        timeout: 60_000,
        // Tests send many requests from one IP; production keeps the default limit.
        env: {
          BOOKING_RATE_LIMIT_PER_HOUR: "1000",
          BOOKING_MAX_PENDING_HOLDS: "1000",
          CRON_SECRET: "e2e-cron-secret-not-for-production",
          // Mail goes to the local SMTP sink from global-setup — nothing leaves the machine.
          SMTP_HOST: "127.0.0.1",
          SMTP_PORT: "2525",
          MAIL_FROM: "EchoRoom <studio@example.com>",
          OWNER_NOTIFY_EMAIL: "owner@example.com",
          // Telegram is replaced by a local stand-in from global-setup.
          TELEGRAM_BOT_TOKEN: "e2e-token",
          TELEGRAM_API_URL: "http://127.0.0.1:2526",
          SITE_URL: baseURL,
        },
      },
});
