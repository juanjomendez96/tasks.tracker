import { expect, test } from "@playwright/test";

// Other devices reach the UI through a `<mac-name>.local` hostname; Vite must not block it.
test("the UI answers requests addressed to a .local hostname", async ({ request, baseURL }) => {
  const port = new URL(baseURL!).port;
  const res = await request.get(baseURL!, { headers: { Host: `my-mac.local:${port}` } });
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain('<div id="root">');
});
