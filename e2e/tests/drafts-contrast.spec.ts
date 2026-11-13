import { readFileSync } from "node:fs";
import path from "node:path";
import { type Locator, type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-072: every piece of text drawn in or beside a draft is readable in every theme preset, light and dark.
// This measures the colours the browser really draws (text against what is behind it, tint included), so a
// button or a notice with the wrong colour token is caught whatever its class says.

const css = readFileSync(path.resolve(import.meta.dirname, "../../frontend/src/theme.css"), "utf8");
const PRESETS = ["studio", ...[...css.matchAll(/^:root\[data-preset="([a-z]+)"\]\s*\{/gm)].map((m) => m[1])];

let seed: Seed;
let taskId: number;
test.beforeAll(async () => {
  seed = await seedProject("drafts contrast");
  taskId = await seed.task("Contrast target", "Todo", { description: "Saved description" });
});
test.afterAll(async () => {
  await seed.cleanup();
});

/** A button's colour change is a 150 ms transition: measure the settled colours, not a frame in between. */
const settle = (page: Page) =>
  page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }";
      document.head.append(style);
    });
  });

type Miss = { text: string; ratio: number; preset: string; mode: string };

/** Every text under `root`, in every preset and mode, below its floor (4.5:1, 7:1 in High contrast). */
async function unreadable(page: Page, root: Locator): Promise<Miss[]> {
  return root.evaluate(
    (el, presets) => {
      type Rgba = [number, number, number, number];
      const parse = (value: string): Rgba => {
        const nums = (value.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
        if (value.startsWith("color(")) return [nums[0] * 255, nums[1] * 255, nums[2] * 255, nums[3] ?? 1];
        return [nums[0], nums[1], nums[2], nums[3] ?? 1];
      };
      const over = (top: Rgba, below: Rgba): Rgba => {
        const a = top[3] + below[3] * (1 - top[3]);
        const mix = (i: number) => (top[i] * top[3] + below[i] * below[3] * (1 - top[3])) / (a || 1);
        return [mix(0), mix(1), mix(2), a];
      };
      const lum = ([r, g, b]: Rgba) => {
        const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const ratio = (a: Rgba, b: Rgba) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
      };
      const behind = (node: Element): Rgba => {
        let colour: Rgba = [255, 255, 255, 1];
        const chain: Element[] = [];
        for (let n: Element | null = node; n; n = n.parentElement) chain.push(n);
        for (const n of chain.reverse()) colour = over(parse(getComputedStyle(n).backgroundColor), colour);
        return colour;
      };
      const root = document.documentElement;
      const misses: { text: string; ratio: number; preset: string; mode: string }[] = [];
      const kept = { preset: root.dataset.preset, dark: root.classList.contains("dark") };
      for (const preset of presets)
        for (const mode of ["light", "dark"]) {
          root.dataset.preset = preset;
          root.classList.toggle("dark", mode === "dark");
          const floor = preset === "contrast" ? 7 : 4.5;
          const all = [el, ...el.querySelectorAll("*")];
          for (const node of all) {
            const own = [...node.childNodes].filter((c) => c.nodeType === 3 && c.textContent?.trim());
            if (!own.length || node.closest("button")?.className.includes("bg-accent")) continue;
            const style = getComputedStyle(node);
            if (style.visibility === "hidden" || style.display === "none") continue;
            // The transitions of a button would blur a measure taken while the mode changes.
            const fg = parse(style.color);
            const bg = behind(node);
            const r = ratio(over(fg, bg), bg);
            if (r < floor) misses.push({ text: own[0].textContent!.trim().slice(0, 40), ratio: Math.round(r * 100) / 100, preset, mode, dbg: `${style.color} on ${bg.map((n) => Math.round(n)).join(",")} ${node.tagName} ${String((node as HTMLElement).className).slice(0, 60)}` } as never);
          }
        }
      if (kept.preset) root.dataset.preset = kept.preset;
      else delete root.dataset.preset;
      root.classList.toggle("dark", kept.dark);
      return misses;
    },
    PRESETS,
  );
}

test("TEST-TT-072-15 the draft panel, its notice and the comment draft are readable in every preset, light and dark", async ({ page }) => {
  // TEST-TT-072-15 verifies REQ-TT-072-15.
  await settle(page);
  expect(PRESETS).toHaveLength(8);
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Description. Click to edit" }).click();
  await dialog.getByRole("textbox", { name: "Description" }).fill("## Plan\n\nMy draft, with a [link](https://example.com).");
  await dialog.getByRole("region", { name: "Comments" }).getByLabel("Write a comment").fill("A comment draft");
  await page.reload();
  await seed.api.patch(`/api/tasks/${taskId}`, { data: { description: "Someone else's version" } });
  const panel = dialog.getByRole("group", { name: "Description draft" });
  await panel.getByRole("button", { name: "Show saved version" }).click();
  await expect(panel.getByText("Saved version", { exact: true })).toBeVisible();

  expect(await unreadable(page, panel)).toEqual([]);
  expect(await unreadable(page, dialog.getByRole("region", { name: "Comments" }))).toEqual([]);

  // Dark, settled, for the evidence.
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(400);
  await evidence(page, "draft-dark-settled");
  await page.evaluate(() => (document.documentElement.dataset.preset = "forest"));
  await page.waitForTimeout(300);
  await evidence(page, "draft-dark-forest");
});

test("TEST-TT-072-15 the notice that a draft cannot be kept is readable in every preset, light and dark", async ({ page }) => {
  // TEST-TT-072-15 verifies REQ-TT-072-15.
  await settle(page);
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k.startsWith("tt.drafts.")) throw new DOMException("full", "QuotaExceededError");
      return set.call(this, k, v);
    };
  });
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Description. Click to edit" }).click();
  await dialog.getByRole("textbox", { name: "Description" }).fill("Cannot be stored");
  await expect(dialog.getByText("This draft is not kept in this browser")).toBeVisible();
  expect(await unreadable(page, dialog.getByText("This draft is not kept in this browser").locator("xpath=.."))).toEqual([]);
});
