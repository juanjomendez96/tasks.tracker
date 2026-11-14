import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { evidence } from "../../helpers";

const settled = (page: import("@playwright/test").Page) =>
  page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));

const ROOT = path.resolve(import.meta.dirname, "../../..");
const DIST = path.join(ROOT, "site/dist");

test("TEST-TT-077-01 verifies REQ-TT-077-01: the sections come in the order of the brief", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Kanban");
  const names = await page.getByRole("heading", { level: 2 }).allInnerTexts();
  expect(names).toEqual([
    "What it is",
    "How it works",
    "Feature tour",
    "Architecture at a glance",
    "Quick start",
  ]);
  await expect(page.getByRole("link", { name: "View on GitHub" }).first()).toHaveAttribute("href", /github\.com/);
  await expect(page.getByRole("link", { name: "Quick start" }).first()).toHaveAttribute("href", "#quick-start");
  await settled(page);
  await evidence(page, "site-desktop-light");
});

test("TEST-TT-077-01 verifies REQ-TT-077-01: the hero shows the board in light and dark", async ({ page }) => {
  await page.goto("/");
  const hero = page.getByRole("region", { name: "The board in light and dark" });
  await expect(hero.getByRole("img")).toHaveCount(2);
  await expect(hero.getByRole("slider", { name: "Compare light and dark" })).toBeVisible();
});

test("TEST-TT-077-01 verifies REQ-TT-077-01: the tour has eight stops, each with a picture and its guide", async ({ page }) => {
  await page.goto("/");
  const stops = page.locator("#tour article");
  await expect(stops).toHaveCount(8);
  for (const title of ["Home", "Ideas into tasks", "Task dialog", "Roadmap", "Analytics", "Canvas", "Claude sessions", "Phones"]) {
    const stop = page.locator("#tour article", { has: page.getByRole("heading", { name: title, exact: true }) });
    await expect(stop.getByRole("img")).toBeVisible();
    await expect(stop.getByRole("link", { name: /guide/i })).toHaveAttribute("href", /code-docs\/features\/[\w-]+\.md$/);
  }
});

test("TEST-TT-077-01 verifies REQ-TT-077-01: the architecture diagram and the quick start", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("img", { name: /web.*api.*PostgreSQL/i })).toBeVisible();
  const start = page.locator("#quick-start");
  await expect(start.getByText("make up").first()).toBeVisible();
  await expect(start.getByRole("button", { name: /Copy/ })).toHaveCount(3);
});

test("TEST-TT-077-02 verifies REQ-TT-077-02: the footer states the release in frontend/package.json", async ({ page }) => {
  const { version } = JSON.parse(readFileSync(path.join(ROOT, "frontend/package.json"), "utf8"));
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText(`v${version}`);
  await expect(footer).toContainText("MIT");
  await expect(footer.getByRole("link", { name: "Documentation" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "Repository" })).toBeVisible();
});

test("TEST-TT-077-07 verifies REQ-TT-077-07: the theme switcher sets the preset and the mode", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("radio", { name: "Night shift" }).check();
  await page.getByRole("radio", { name: "Dark" }).check();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-preset", "night");
  await expect(html).toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveAttribute("data-preset", "night"); // remembered
  await expect(html).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("radio", { name: "Light" }).check();
  await expect(html).not.toHaveClass(/dark/);
  await page.getByRole("radio", { name: "Soft studio" }).check();
  await expect(html).toHaveAttribute("data-preset", "studio");
});

test("TEST-TT-077-07 verifies REQ-TT-077-07: System follows the browser's colour scheme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await settled(page);
  await evidence(page, "site-desktop-dark");
});

test("TEST-TT-077-13 verifies REQ-TT-077-13: title, description, Open Graph tags and favicon", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Tasks Tracker/);
  for (const sel of [
    'meta[name="description"]',
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[property="og:image"]',
    'link[rel="icon"]',
  ]) {
    const el = page.locator(sel);
    await expect(el, sel).toHaveCount(1);
    expect(await el.getAttribute(sel.startsWith("link") ? "href" : "content"), sel).toBeTruthy();
  }
});

test("TEST-TT-077-13 verifies REQ-TT-077-13: images carry sizes, load async and lazily below the fold", async ({ page }) => {
  await page.goto("/");
  const imgs = await page.locator("img").evaluateAll((els) =>
    els.map((e) => {
      const i = e as HTMLImageElement;
      return { src: i.getAttribute("src"), w: i.getAttribute("width"), h: i.getAttribute("height"), dec: i.decoding, lazy: i.loading, inTour: !!i.closest("#tour") };
    }),
  );
  expect(imgs.length).toBeGreaterThan(8);
  for (const i of imgs) {
    expect(i.w && i.h, i.src ?? "").toBeTruthy();
    expect(i.dec, i.src ?? "").toBe("async");
    if (i.inTour) expect(i.lazy, i.src ?? "").toBe("lazy");
  }
});

test("TEST-TT-077-13 verifies REQ-TT-077-13: the built site stays under 4 MB", () => {
  const size = (dir: string): number =>
    readdirSync(dir).reduce((sum, f) => {
      const p = path.join(dir, f);
      return sum + (statSync(p).isDirectory() ? size(p) : statSync(p).size);
    }, 0);
  const bytes = size(DIST);
  console.log(`site/dist: ${(bytes / 1024).toFixed(0)} KB`);
  expect(bytes).toBeLessThan(4 * 1024 * 1024);
});

test("TEST-TT-077-14 verifies REQ-TT-077-14: the build is site/dist and git ignores it", async () => {
  expect(statSync(path.join(DIST, "index.html")).isFile()).toBe(true);
  const gitignore = readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  expect(gitignore).toMatch(/^dist\/$/m);
});

test("TEST-TT-077-01 verifies REQ-TT-077-01: every in-page link has a target and every image loads", async ({ page }) => {
  await page.goto("/");
  const hashes = await page.locator('a[href^="#"]').evaluateAll((as) => as.map((a) => a.getAttribute("href") as string));
  for (const h of new Set(hashes)) if (h.length > 1) await expect(page.locator(h), h).toHaveCount(1);
  await page.evaluate(async () => {
    for (const img of document.querySelectorAll("img")) {
      img.loading = "eager";
    }
  });
  await expect
    .poll(() => page.locator("img").evaluateAll((els) => els.every((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0)))
    .toBe(true);
});

for (const width of [1280, 1440]) {
  test(`TEST-TT-077-01 verifies REQ-TT-077-01: the hero picture stays inside the content at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const frame = (await page.locator(".hero .frame").boundingBox())!;
    const container = (await page.locator(".hero .container").boundingBox())!;
    expect(frame.x + frame.width).toBeLessThanOrEqual(container.x + container.width + 1);
    const shadow = frame.x + frame.width + 8; // the coral offset shadow
    expect(shadow).toBeLessThanOrEqual(width);
  });
}
