import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createPerson, retire } from "../../auth";
import { evidence, sessionApi } from "../../helpers";

const { version } = JSON.parse(readFileSync(new URL("../../../frontend/package.json", import.meta.url), "utf8")) as {
  version: string;
};

test("TEST-TT-081-02 verifies REQ-TT-081-01 and REQ-TT-081-02: phone account menu shows the version in both modes", async ({ page, context }) => {
  const admin = await sessionApi();
  const person = await createPerson(admin);
  try {
    await context.clearCookies();
    await context.addCookies((await person.api.storageState()).cookies);
    await page.goto("/");
    const account = page.getByRole("banner", { name: "Top bar" })
      .getByRole("button", { name: `Account and theme: ${person.username}` });
    await account.tap();
    const menu = page.getByRole("menu");
    const label = menu.getByText(`v${version}`, { exact: true });
    const darkMode = page.locator("html");
    await expect(darkMode).not.toHaveClass(/\bdark\b/);
    await expect(label).toBeVisible();
    await expect(label).toBeInViewport();
    expect(await label.evaluate((element) => element.tabIndex)).toBe(-1);
    await evidence(page, "app-version-phone-light");

    await menu.getByRole("menuitemradio", { name: "Dark" }).tap();
    await expect(darkMode).toHaveClass(/\bdark\b/);
    await expect(label).toBeVisible();
    await expect(label).toBeInViewport();
    await evidence(page, "app-version-phone-dark");
  } finally {
    await retire(admin, person);
    await admin.dispose();
  }
});
