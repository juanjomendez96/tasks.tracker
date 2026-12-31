import { readFileSync } from "node:fs";
import path from "node:path";
import { evidence } from "../../helpers";
import { expect, test } from "@playwright/test";

// REQ-TT-077-10: the same build, served under a sub-path as on a github.io project page.
test("TEST-TT-077-10 verifies REQ-TT-077-10 and TEST-TT-080-02 verifies REQ-TT-080-05: the page works under a subpath", async ({ page, baseURL }) => {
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
  const { version } = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../frontend/package.json"), "utf8"));
  await expect(page.getByRole("contentinfo")).toContainText(`v${version}`);
  await expect(page.getByRole("link", { name: "View on GitHub" }).first()).toHaveAttribute("href", "https://github.com/juanjomendez96/tasks.tracker");
  await expect(page.getByRole("link", { name: "Quick start" }).first()).toHaveAttribute("href", "#quick-start");
  await page.waitForLoadState("networkidle");
  expect(urls.some((url) => url.endsWith(".woff2"))).toBe(true);
  await evidence(page, "site-pages-desktop");
  expect(failed).toEqual([]);
  const base = `${baseURL}/some/sub/path/`;
  expect(urls.filter((u) => u.endsWith(".js") || u.endsWith(".css") || u.endsWith(".woff2") || u.endsWith(".png")).length).toBeGreaterThan(6);
  for (const u of urls) expect(u.startsWith(base), u).toBe(true); // nothing asked for at the server root
});

test("TEST-TT-077-10 verifies REQ-TT-077-10: the build uses no root-relative path", async () => {
  const html = readFileSync(path.resolve(import.meta.dirname, "../../../site/dist/index.html"), "utf8");
  expect(html).not.toMatch(/(?:src|href)=["']\/(?!\/)/);
});

test("TEST-TT-080-03 verifies REQ-TT-080-07: the social image uses the published hero asset", async ({ page }) => {
  await page.goto("/some/sub/path/");
  const preload = await page.locator('link[rel="preload"][as="image"]').getAttribute("href");
  expect(preload).toMatch(/^\.\/assets\/.+\.png$/);
  const imageURL = new URL(preload!, "https://juanjomendez96.github.io/tasks.tracker/");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", imageURL.href);
  expect((await page.request.get(new URL(preload!, page.url()).href)).ok()).toBe(true);
});
