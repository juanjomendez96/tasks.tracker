import { type BrowserContext, type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject, sessionApi } from "../helpers";
import { totpCode } from "../totp";

// TT-033: every Copy button copies, also where `navigator.clipboard` does not exist (plain http on a
// LAN address is not a secure context). Playwright runs on localhost, so the tests remove the API.

/** As on http://192.168.x.x: no Clipboard API. Runs in the page before its own scripts. */
const noClipboard = () =>
  Object.defineProperty(Navigator.prototype, "clipboard", { get: () => undefined, configurable: true });
/** Neither the Clipboard API nor `execCommand("copy")` works. */
const nothingCopies = () => {
  Object.defineProperty(Navigator.prototype, "clipboard", { get: () => undefined, configurable: true });
  document.execCommand = () => false;
};

let seed: Seed;
const stamp = Date.now().toString(36);
const made: string[] = []; // usernames to disable afterwards

test.beforeAll(async () => {
  seed = await seedProject("copy");
});

test.afterAll(async () => {
  const admin = await sessionApi();
  const users = (await (await admin.get("/api/users")).json()) as { id: number; username: string }[];
  for (const u of users) if (made.includes(u.username)) await admin.patch(`/api/users/${u.id}`, { data: { disabled: true } });
  await admin.dispose();
  await seed.cleanup();
});

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

/** The clipboard, read from a fresh page of the same browser context (with the Clipboard API). */
async function clipboard(context: BrowserContext) {
  const reader = await context.newPage();
  await reader.goto("/");
  const text = await reader.evaluate(() => navigator.clipboard.readText());
  await reader.close();
  return text;
}

/** Whether a text area holding `value` is still in the page (the fallback must remove its own). */
const leftBehind = (page: Page, value: string) =>
  page.evaluate((v) => [...document.querySelectorAll("textarea")].some((a) => a.value === v), value);

async function newToken(page: Page) {
  await page.goto("/settings/security");
  await page.getByLabel("Name").fill(`e2e copy ${Date.now().toString(36)}`);
  await page.getByRole("button", { name: "Create token" }).click();
  const shown = page.getByLabel("New token");
  await expect(shown).toBeVisible();
  return (await shown.textContent())!.trim();
}

test("Copy works with the Clipboard API and says Copied", async ({ page, context }) => {
  // TEST-TT-033-01 verifies REQ-TT-033-01 (localhost, a secure context).
  const token = await newToken(page);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(token);
});

test("without the Clipboard API, Copy still copies the token and leaves nothing behind", async ({ page, context }) => {
  // TEST-TT-033-02 verifies REQ-TT-033-02 (plain http on a LAN address).
  await page.addInitScript(noClipboard);
  const token = await newToken(page);
  expect(await page.evaluate(() => typeof navigator.clipboard)).toBe("undefined");
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await clipboard(context)).toBe(token);
  expect(await leftBehind(page, token)).toBe(false);
});

test("when nothing can copy, the person is told and the text is selected for Ctrl+C", async ({ page }) => {
  // TEST-TT-033-03 verifies REQ-TT-033-03.
  await page.addInitScript(nothingCopies);
  const token = await newToken(page);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByText("Press Ctrl+C (⌘C on a Mac) to copy")).toBeVisible();
  const field = page.getByLabel("Text to copy");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(token);
  const selected = await field.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd));
  expect(selected).toBe(token);
  await evidence(page, "copy-failed");
});

test("the task key in the task dialog copies the key", async ({ page, context }) => {
  // TEST-TT-033-04 verifies REQ-TT-033-04 (task key), with and without the Clipboard API.
  const id = await seed.task("Copy my key", "Todo");
  const key = ((await (await seed.api.get(`/api/tasks/${id}`)).json()) as { key: string }).key;
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${id}`);
  await page.getByRole("button", { name: `Task key ${key}. Click to copy` }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(key);

  const lan = await context.newPage();
  await lan.addInitScript(noClipboard);
  await page.evaluate(() => navigator.clipboard.writeText("something else"));
  await lan.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${id}`);
  await lan.getByRole("button", { name: `Task key ${key}. Click to copy` }).click();
  await expect.poll(() => clipboard(context)).toBe(key);
});

test("the recovery codes' Copy all copies every code, one per line", async ({ browser, baseURL }) => {
  // TEST-TT-033-04 verifies REQ-TT-033-04 (recovery codes), on a page without the Clipboard API.
  const admin = await sessionApi();
  const username = `e2e.codes.${stamp}`;
  const temporary = `temp-${Math.random().toString(36).slice(2)}-passphrase`;
  const res = await admin.post("/api/users", { data: { username, password: temporary, app_role: "user" } });
  expect(res.ok(), await res.text()).toBeTruthy();
  made.push(username);
  await admin.dispose();

  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
    baseURL,
  });
  const them = await context.newPage();
  await them.addInitScript(noClipboard);
  await them.goto("/");
  await them.getByLabel("Username").fill(username);
  await them.getByLabel("Password").fill(temporary);
  await them.getByRole("button", { name: "Continue" }).click();
  const secret = (await them.locator("code.select-all").textContent())!.trim();
  await them.getByLabel("6-digit code").fill(totpCode(secret));
  await them.getByRole("button", { name: "Confirm and continue" }).click();
  const items = them.getByRole("list", { name: "Recovery codes" }).getByRole("listitem");
  await expect(items).toHaveCount(10);
  const codes = await items.allTextContents();
  await them.getByRole("button", { name: "Copy all" }).click();
  await expect(them.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await clipboard(context)).toBe(codes.join("\n"));
  await context.close();
});

test("New user and Reset password copy the username and temporary password", async ({ page, context }) => {
  // TEST-TT-033-05 verifies REQ-TT-033-05: in a dialog, with the Clipboard API (New user) and
  // without it (Reset password, TEST-TT-033-02 in a dialog).
  const username = `e2e.copy.${stamp}`;
  made.push(username);
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "New user" }).click();
  const dialog = page.getByRole("dialog", { name: "New user" });
  await dialog.getByLabel("Username").fill(username);
  await dialog.getByRole("button", { name: "Create user" }).click();
  await expect(dialog.getByRole("heading", { name: "User created" })).toBeVisible();
  const temporary = (await dialog.locator("code").nth(1).textContent())!;
  await dialog.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `Username: ${username}\nTemporary password: ${temporary}`,
  );
  await evidence(page, "copy-credentials");
  await dialog.getByRole("button", { name: "Done" }).click();

  const lan = await context.newPage();
  await lan.addInitScript(noClipboard);
  await lan.goto("/admin/users");
  await lan.getByLabel("Search people").fill(username);
  await lan.getByRole("button", { name: `Open ${username}`, exact: true }).click();
  await lan.getByRole("dialog", { name: username }).getByRole("button", { name: "Reset password" }).click();
  const reset = lan.getByRole("dialog", { name: "Reset password" });
  await reset.getByRole("button", { name: "Reset password" }).click();
  const fresh = (await reset.locator("code").nth(1).textContent())!;
  await reset.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(reset.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await clipboard(context)).toBe(`Username: ${username}\nTemporary password: ${fresh}`);
  expect(await leftBehind(lan, fresh)).toBe(false);
});
