import { defineConfig, devices } from "@playwright/test";
import { runFiles } from "./auth";

// Runs against a live stack (`make up`): the UI at E2E_BASE_URL, its /api proxied to the API.

// Spec files run on 4 workers at once (TT-039); E2E_WORKERS=2 or E2E_WORKERS=50% changes that.
const workers = process.env.E2E_WORKERS;
const browser = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };
// A phone (TT-052): the iPhone 13's viewport, touch and mobile layout, in the Chromium we install.
const phone = { ...devices["iPhone 13"], browserName: "chromium" as const, defaultBrowserType: "chromium" as const };
// The phone flows live in tests/phone and run only on the phone project, once.
const phoneDir = "**/phone/**";

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  globalSetup: "./global-setup.ts",
  globalTeardown: "./global-teardown.ts",
  // Files in parallel, the tests of one file in order on one worker: many files seed one project in
  // beforeAll and later tests build on earlier ones. Every file makes its own projects and accounts.
  fullyParallel: false,
  workers: workers?.endsWith("%") ? workers : Number(workers ?? 4),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    storageState: runFiles().state, // this worker's run account (each worker loads the config)
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    trace: "retain-on-failure",
    colorScheme: "light",
  },
  projects: [
    { name: "chromium", grepInvert: /@alone/, testIgnore: phoneDir, use: browser },
    { name: "phone", testMatch: phoneDir, use: phone },
    // Tests tagged @alone measure speed or load the API with hundreds of tasks: they run after the
    // others, one at a time, so neither slows the other down (TT-039).
    { name: "alone", grep: /@alone/, dependencies: ["chromium"], workers: 1, testIgnore: phoneDir, use: browser },
  ],
});
