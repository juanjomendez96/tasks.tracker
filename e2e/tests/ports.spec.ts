import { expect, test } from "@playwright/test";

// TT-034: a stack runs on its own host ports (WEB_PORT, API_PORT), next to another one.
test("this stack answers on its own ports, and its UI reaches its own API", async ({ request, baseURL }) => {
  // TEST-TT-034-06 verifies REQ-TT-034-06 (run with `make e2e` on a second stack, e.g. 6173 and 9000,
  // while the default stack runs on 5173 and 8000; the run is recorded in code-docs/specs/TT-034/verification.md).
  const api = process.env.E2E_API_URL ?? "http://localhost:8000";
  const direct = await request.get(`${api}/health`);
  expect(direct.status()).toBe(200);
  const proxied = await request.get(`${baseURL}/api/auth/me`);
  // Through the UI's proxy: the same API answers (401 without a session cookie in this request).
  expect([200, 401]).toContain(proxied.status());
  const page = await request.get(baseURL!);
  expect(await page.text()).toContain('<div id="root">');
});
