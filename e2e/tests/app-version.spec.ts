import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { evidence } from "../helpers";

const { version } = JSON.parse(readFileSync(new URL("../../frontend/package.json", import.meta.url), "utf8")) as {
  version: string;
};

test("TEST-TT-081-01 verifies REQ-TT-081-01 and REQ-TT-081-02: desktop account menu shows the build version", async ({ page }) => {
  await page.goto("/");
  const account = page.getByRole("button", { name: /^Account and theme:/ });
  const label = page.getByText(`v${version}`, { exact: true });
  await expect(account).toBeVisible();
  await expect(label).toHaveCount(0);
  await account.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu.getByText(`v${version}`, { exact: true })).toBeVisible();
  expect(await label.evaluate((element) => element.tabIndex)).toBe(-1);
  await expect(menu.getByRole("menuitem", { name: "Password and sign-in" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitem", { name: "Administration" })).toBeFocused();
  await evidence(page, "app-version-desktop");
  await page.keyboard.press("Escape");
  await expect(account).toBeFocused();
  await expect(label).toHaveCount(0);
});
