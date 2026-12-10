// End-to-end tests of the built docs site, gallery included:
// `vp run --filter @ghost-ds/docs test:e2e`. After an intended change of what a screen reader gets,
// `test:e2e:update` rewrites the ARIA snapshots.
// Chrome: CHROME_PATH, else /usr/sbin/google-chrome-stable, else Playwright's Chromium.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const fromHere = (path) => fileURLToPath(new URL(path, import.meta.url));
const URL_ = "http://localhost:4175";
const SYSTEM_CHROME = "/usr/sbin/google-chrome-stable";
const CI = !!process.env.CI;

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.mjs",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  // CI never writes a snapshot, so a new page without a committed one fails.
  updateSnapshots: CI ? "none" : "missing",
  expect: {
    toMatchAriaSnapshot: {
      pathTemplate: "{testDir}/__snapshots__/{arg}{ext}",
      // By default an element the snapshot doesn't list still passes.
      children: "deep-equal",
    },
  },
  outputDir: fromHere("../../../reports/e2e/results"),
  reporter: [
    ["list"],
    ["html", { outputFolder: fromHere("../../../reports/e2e/html"), open: "never" }],
  ],
  use: { baseURL: URL_, trace: "on-first-retry" },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          executablePath:
            process.env.CHROME_PATH || (existsSync(SYSTEM_CHROME) ? SYSTEM_CHROME : undefined),
        },
      },
    },
  ],
  // The production build, which is what gets published. Never a server that is already running,
  // which could be serving another checkout: a busy port is an error.
  webServer: {
    command: "vitepress preview . --port 4175",
    cwd: fromHere("../../"),
    url: URL_,
    reuseExistingServer: false,
  },
});
