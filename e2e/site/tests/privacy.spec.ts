import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "../../..");

test("TEST-TT-077-08 verifies REQ-TT-077-08: a full visit, a theme change and a Play run reach only this origin", async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const seen: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("data:") && !r.url().startsWith("blob:")) seen.push(r.url());
  });
  await page.goto("/");
  for (let y = 0; y < 12; y++) {
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(60);
  }
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("radio", { name: "Ocean" }).check(); // a preset with its own font
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.getByRole("log", { name: "Claude session" }).locator("[data-line]")).toHaveCount(6, { timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  expect(seen.length).toBeGreaterThan(5);
  for (const url of seen) expect(new URL(url).origin, url).toBe(origin);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
});

test("TEST-TT-077-08 verifies REQ-TT-077-08: every font a preset uses is loaded from this origin", async ({ page, baseURL }) => {
  const fonts: string[] = [];
  page.on("response", (r) => {
    if (r.request().resourceType() === "font") fonts.push(r.url());
  });
  await page.goto("/");
  for (const id of ["night", "drafting", "studio"]) {
    await page.evaluate((v) => (document.documentElement.dataset.preset = v), id);
    await page.evaluate(() => document.fonts.ready);
  }
  await page.waitForLoadState("networkidle");
  expect(fonts.length).toBeGreaterThanOrEqual(3);
  for (const f of fonts) expect(f.startsWith(baseURL!), f).toBe(true);
});

test("TEST-TT-077-08 verifies REQ-TT-077-08: the build holds no outside address except links", () => {
  const files: string[] = [];
  const walk = (d: string) =>
    readdirSync(d).forEach((f) => {
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(html|js|css|svg)$/.test(f)) files.push(p);
    });
  walk(path.join(ROOT, "site/dist"));
  expect(files.length).toBeGreaterThan(2);
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    // Fetch-capable references: src/href of resources, CSS url() and @import, fetch/XHR/import().
    expect(text, f).not.toMatch(/(?:src|srcset)=["']https?:/i);
    expect(text, f).not.toMatch(/<link[^>]+href=["']https?:/i);
    expect(text, f).not.toMatch(/url\(\s*["']?https?:/i);
    expect(text, f).not.toMatch(/@import\s+(?:url\()?["']?https?:/i);
    expect(text, f).not.toMatch(/\bfetch\(\s*["'`]https?:/);
    expect(text, f).not.toMatch(/XMLHttpRequest|sendBeacon|WebSocket|EventSource/);
  }
});

test("TEST-TT-077-09 verifies REQ-TT-077-09: every picture is a screenshot from code-docs/assets", () => {
  const images = readFileSync(path.join(ROOT, "site/src/images.ts"), "utf8");
  const sources = [...images.matchAll(/from\s+"([^"]+\.(?:png|svg|jpg|webp))/g)].map((m) => m[1]);
  expect(sources.length).toBeGreaterThanOrEqual(10);
  for (const s of sources) expect(s, s).toMatch(/code-docs\/assets\/[\w-]+\.png$/);
});
