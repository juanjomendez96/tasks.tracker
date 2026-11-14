import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";

// REQ-TT-077-11 (axe, the keyboard path) and REQ-TT-077-12 (reduced motion).
const PRESETS = ["studio", "night", "drafting", "contrast", "warm", "forest", "ocean", "mono"];

async function look(page: Page, preset: string, dark: boolean) {
  await page.goto("/");
  await page.evaluate(
    ([p, d]) => {
      document.documentElement.dataset.preset = p as string;
      document.documentElement.classList.toggle("dark", d as boolean);
    },
    [preset, dark],
  );
}

for (const preset of PRESETS) {
  for (const dark of [false, true]) {
    test(`TEST-TT-077-11 verifies REQ-TT-077-11: axe finds nothing serious in ${preset} ${dark ? "dark" : "light"}`, async ({ page }) => {
      await look(page, preset, dark);
      await page.evaluate(() => document.querySelectorAll("img").forEach((i) => (i.loading = "eager")));
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const bad = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  }
}

test("TEST-TT-077-11 verifies REQ-TT-077-11: axe also passes with a card's task view open", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Design the onboarding emails" }).click();
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(result.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

test("TEST-TT-077-11 verifies REQ-TT-077-11: Tab reaches the whole demo, in order, with a visible focus ring", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("region", { name: "Mini board" }).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Draft the launch checklist" }).focus();
  const seen: string[] = [];
  for (let i = 0; i < 16; i++) {
    const label = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const cs = getComputedStyle(el);
      const visible = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2;
      return `${el.getAttribute("aria-label") ?? el.textContent?.trim()}|${visible}`;
    });
    seen.push(label);
    await page.keyboard.press("Tab");
  }
  expect(seen.every((s) => s.endsWith("|true")), seen.join("\n")).toBe(true);
  const names = seen.map((s) => s.split("|")[0]);
  expect(names).toContain("Move “Interview three pilot customers” to column");
  expect(names).toContain("Move “Set up the shared calendar” to column");
  // Then the terminal's controls, in order.
  const controls: string[] = [];
  for (let i = 0; i < 40 && controls.length < 3; i++) {
    const name = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
    if (["Play", "Step", "Restart"].includes(name)) controls.push(name);
    await page.keyboard.press("Tab");
  }
  expect(controls).toEqual(["Play", "Step", "Restart"]);
});

test("TEST-TT-077-11 verifies REQ-TT-077-11: the theme panel works from the keyboard and Escape closes it", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Theme" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio", { name: "Soft studio" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("radio", { name: "Soft studio" })).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("TEST-TT-077-12 verifies REQ-TT-077-12: with reduced motion nothing animates and nothing starts alone", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.getByRole("log", { name: "Claude session" }).locator("[data-line]")).toHaveCount(0);
  await page.getByRole("button", { name: "Play" }).click(); // still works on demand
  await expect(page.getByRole("log", { name: "Claude session" }).locator("[data-line]")).not.toHaveCount(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("TEST-TT-077-12 verifies REQ-TT-077-12: the stylesheet turns transitions off only under reduced motion", async ({ page }) => {
  const duration = () => page.evaluate(() => getComputedStyle(document.querySelector(".btn")!).transitionDuration);
  await page.goto("/");
  expect(await duration()).not.toBe("0s"); // the buttons do have a transition...
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await duration()).toBe("0s"); // ...and the reduce block removes it
});
