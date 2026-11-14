import { defineConfig } from "@playwright/test";

// `make screenshots` (TT-074): the pictures of the README and the feature guides. Not part of the
// e2e suite and not run by the pre-push hook. It runs against a live stack and seeds a demo project
// with invented names, then deletes it, so no real data is ever shown.
export default defineConfig({
  testDir: "./screenshots",
  outputDir: "./test-results-screenshots",
  workers: 1,
  fullyParallel: false,
  timeout: 240_000,
  reporter: "list",
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173" },
});
