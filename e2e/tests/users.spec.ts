import { expect, test } from "@playwright/test";
import { evidence, sessionApi } from "../helpers";
import { totpCode } from "../totp";

const stamp = Date.now().toString(36);
const username = `e2e.user.${stamp}`;
const created: number[] = [];

test.afterAll(async () => {
  const api = await sessionApi();
  const users = (await (await api.get("/api/users")).json()) as { id: number; username: string }[];
  for (const u of users) if (u.username === username) await api.patch(`/api/users/${u.id}`, { data: { disabled: true } });
  await api.dispose();
  void created;
});

test("an admin creates a user, who enrols an authenticator and picks their own password", async ({ page, browser }) => {
  // TEST-TT-007-30 verifies REQ-TT-007-30: admins see the user screen; TEST-TT-007-17 verifies
  // REQ-TT-007-17 and TEST-TT-007-21 verifies REQ-TT-007-21 in the browser (QR code, recovery codes).
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "Administration", level: 1 })).toBeVisible();
  // TEST-TT-078-03 verifies REQ-TT-078-02: the page's two views are Users and Access.
  const views = page.getByRole("group", { name: "View" }).getByRole("button");
  await expect(views).toHaveText(["Users", "Access"]);
  await expect(views.first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Search users")).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await evidence(page, "tt078-administration-page");
  await page.getByRole("button", { name: "New user" }).click();
  const dialog = page.getByRole("dialog", { name: "New user" });
  await dialog.getByLabel("Username").fill(username);
  await evidence(page, "users-new-user");
  await dialog.getByRole("button", { name: "Create user" }).click();
  await expect(dialog.getByRole("heading", { name: "User created" })).toBeVisible();
  const temporary = (await dialog.locator("code").nth(1).textContent())!;
  await evidence(page, "users-created");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: `Open ${username}`, exact: true })).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(username) })).toContainText("Must change password");
  await evidence(page, "users-list");

  // The new person signs in from their own browser.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 1440, height: 900 } });
  const them = await context.newPage();
  await them.goto("/");
  await them.getByLabel("Username").fill(username);
  await them.getByLabel("Password").fill("not the password at all");
  await them.getByRole("button", { name: "Continue" }).click();
  await expect(them.getByRole("alert")).toContainText("Invalid username or password");
  await them.getByLabel("Password").fill(temporary);
  await them.getByRole("button", { name: "Continue" }).click();

  await expect(them.getByRole("heading", { name: "Set up your authenticator" })).toBeVisible();
  const qr = them.getByRole("img", { name: /QR code/ });
  await expect(qr).toBeVisible();
  expect(await qr.getAttribute("src")).toMatch(/^data:image\/svg\+xml/); // drawn by our server, no outside request
  await evidence(them, "enrol-qr");
  const secret = (await them.locator("code.select-all").textContent())!.trim();
  await them.getByLabel("6-digit code").fill(totpCode(secret));
  await them.getByRole("button", { name: "Confirm and continue" }).click();

  await expect(them.getByRole("heading", { name: "Save your recovery codes" })).toBeVisible();
  await expect(them.getByRole("list", { name: "Recovery codes" }).getByRole("listitem")).toHaveCount(10);
  await evidence(them, "recovery-codes");
  await them.getByLabel("I have saved these codes").check();
  await them.getByRole("button", { name: /Continue to Tasks Tracker/ }).click();

  // The password an admin chose is temporary: nothing else works until it is changed.
  await expect(them.getByRole("heading", { name: "Choose your own password" })).toBeVisible();
  await evidence(them, "must-change-password");
  const form = them.locator("form");
  await form.getByLabel("Current password").fill(temporary);
  await form.getByLabel("New password (12 characters or more)").fill("short");
  await form.getByLabel("New password again").fill("short");
  await form.getByRole("button", { name: "Change password" }).click();
  await expect(them.getByRole("alert")).toContainText("at least 12 characters");
  await form.getByLabel("New password (12 characters or more)").fill("my own long passphrase");
  await form.getByLabel("New password again").fill("my own long passphrase");
  await form.getByRole("button", { name: "Change password" }).click();
  await expect(them.getByRole("button", { name: `Account and theme: ${username}` })).toBeVisible();

  // A plain user does not see the user screen, and cannot open it.
  await expect(them.getByRole("link", { name: "Administration" })).toHaveCount(0);
  await them.goto("/admin/users");
  await expect(them).toHaveURL(/\/$|\/p\//);
  await expect(them.getByRole("heading", { name: "Administration", level: 1 })).toHaveCount(0);
  await them.goto("/settings/security");
  await expect(them.getByRole("heading", { name: "Password and sign-in" })).toBeVisible();
  await evidence(them, "security-settings");
  await context.close();

  // The admin resets their authenticator: their next sign-in starts enrolment again.
  await page.reload();
  await page.getByLabel("Search users").fill(username);
  await page.getByRole("button", { name: `Open ${username}`, exact: true }).click();
  await page.getByRole("dialog", { name: username }).getByRole("button", { name: "Reset authenticator" }).click();
  await page.getByRole("dialog", { name: `Reset the authenticator of ${username}?` }).getByRole("button", { name: "Reset authenticator" }).click();
  const panel = page.getByRole("dialog", { name: username });
  await expect(panel).toContainText("No authenticator yet");
  await evidence(page, "users-after-mfa-reset");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("row", { name: new RegExp(username) })).toContainText("No authenticator yet");
});
