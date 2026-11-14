import { defineConfig, devices } from "@playwright/test";

// The landing page's tests (TT-077, ADR-0020). No global setup and no app stack: the web server builds
// site/ and serves site/dist at "/" and at "/some/sub/path/" (the sub-path test). `make site-e2e` runs
// them alone; `make e2e` runs them after the app suite. Tests without a `page` are plain unit tests.
const PORT = Number(process.env.SITE_PORT ?? 4177);
const phone = {
  ...devices["iPhone 13"],
  browserName: "chromium" as const,
  defaultBrowserType: "chromium" as const,
  deviceScaleFactor: 2,
};

export default defineConfig({
  testDir: "./site/tests",
  outputDir: "./test-results-site",
  fullyParallel: true,
  workers: 4,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report-site" }]] : "list",
  // SITE_NO_SERVER=1 skips the build, for the page-less tests while writing code.
  webServer: process.env.SITE_NO_SERVER
    ? undefined
    : {
        command: "npm --prefix ../site run build && node ../site/scripts/serve.mjs",
        port: PORT,
        env: { PORT: String(PORT) },
        reuseExistingServer: false,
        timeout: 180_000,
      },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", testIgnore: "**/phone.spec.ts" },
    { name: "phone", testMatch: "**/phone.spec.ts", use: phone },
  ],
});
