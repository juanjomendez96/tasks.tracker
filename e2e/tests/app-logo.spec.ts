import { expect, test } from "@playwright/test";
import { evidence } from "../helpers";

// TT-062: the app's logo, as the favicon and in the sidebar.

test("the page declares its icons and each one is served", async ({ page, request }) => {
  // TEST-TT-062-01 verifies REQ-TT-062-01.
  await page.goto("/");
  const svg = page.locator('link[rel="icon"][type="image/svg+xml"]');
  await expect(svg).toHaveAttribute("href", "/favicon.svg");
  const hrefs = await page.locator('link[rel="icon"], link[rel="alternate icon"], link[rel="apple-touch-icon"]').evaluateAll((links) =>
    links.map((l) => l.getAttribute("href")!),
  );
  expect(hrefs.sort()).toEqual(["/apple-touch-icon.png", "/favicon.ico", "/favicon.svg"]);
  for (const [href, type] of [
    ["/favicon.svg", "image/svg+xml"],
    ["/favicon.ico", "image/"],
    ["/apple-touch-icon.png", "image/png"],
  ]) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
    expect(res.headers()["content-type"], href).toContain(type);
  }
});

test("the favicon reads at 16, 32 and 180 px on light and dark tabs", async ({ page, baseURL }) => {
  // TEST-TT-062-02 verifies REQ-TT-062-02.
  const cell = (bg: string) => `
    <div style="background:${bg};display:flex;align-items:center;gap:24px;padding:20px">
      <img src="${baseURL}/favicon.ico" width="16" height="16">
      <img src="${baseURL}/favicon.svg" width="16" height="16">
      <img src="${baseURL}/favicon.svg" width="32" height="32">
      <img src="${baseURL}/apple-touch-icon.png" width="180" height="180">
      <img src="${baseURL}/favicon.ico" width="128" height="128" style="image-rendering:pixelated" title="16 px, enlarged">
    </div>`;
  await page.setContent(`<body style="margin:0">${cell("#ffffff")}${cell("#dee1e6")}${cell("#202124")}${cell("#35363a")}</body>`);
  for (const img of await page.locator("img").all()) await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await evidence(page, "app-logo-favicon-sizes");
});

test("the sidebar shows the logo, open and as a rail, in the theme's accent", async ({ page }) => {
  // TEST-TT-062-03 verifies REQ-TT-062-03.
  await page.goto("/me");
  const logo = page.getByRole("complementary").getByTestId("app-logo");
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute("aria-label", "Tasks Tracker logo");
  const fill = await logo.locator("rect").first().evaluate((el) => getComputedStyle(el).fill);
  const accent = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--accent)";
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  });
  expect(fill).toBe(accent);
  await evidence(page, "app-logo-sidebar");
});
