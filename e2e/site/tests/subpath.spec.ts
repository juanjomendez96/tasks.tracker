import { expect, test } from "@playwright/test";

// REQ-TT-077-10: the same build, served under a sub-path as on a github.io project page.
test("TEST-TT-077-10 verifies REQ-TT-077-10: the page, its assets and the demo work under /some/sub/path/", async ({ page, baseURL }) => {
  const failed: string[] = [];
  const urls: string[] = [];
  page.on("response", (r) => {
    urls.push(r.url());
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  await page.goto("/some/sub/path/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Step" }).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.getByRole("log", { name: "Claude session" })).toContainText("create_task");
  await page.evaluate(() => document.querySelectorAll("img").forEach((i) => (i.loading = "eager")));
  await expect
    .poll(() => page.locator("img").evaluateAll((els) => els.every((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0)))
    .toBe(true);
  await page.waitForLoadState("networkidle");
  expect(failed).toEqual([]);
  const base = `${baseURL}/some/sub/path/`;
  expect(urls.filter((u) => u.endsWith(".js") || u.endsWith(".css") || u.endsWith(".woff2") || u.endsWith(".png")).length).toBeGreaterThan(6);
  for (const u of urls) expect(u.startsWith(base), u).toBe(true); // nothing asked for at the server root
});

test("TEST-TT-077-10 verifies REQ-TT-077-10: the build uses no root-relative path", async () => {
  const { readFileSync } = await import("node:fs");
  const path = await import("node:path");
  const html = readFileSync(path.resolve(import.meta.dirname, "../../../site/dist/index.html"), "utf8");
  expect(html).not.toMatch(/(?:src|href)=["']\/(?!\/)/);
});
