import { expect, test } from "@playwright/test";
import { createPerson, retire } from "../auth";
import { evidence, seedProject, sessionApi } from "../helpers";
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
  await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
  await page.getByRole("button", { name: "New user" }).click();
  const dialog = page.getByRole("dialog", { name: "New user" });
  await dialog.getByLabel("Username").fill(username);
  await evidence(page, "users-new-user");
  await dialog.getByRole("button", { name: "Create user" }).click();
  await expect(dialog.getByRole("heading", { name: "User created" })).toBeVisible();
  const temporary = (await dialog.locator("code").nth(1).textContent())!;
  await evidence(page, "users-created");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("cell", { name: username, exact: true })).toBeVisible();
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
  await expect(them.getByRole("button", { name: "Sign out" })).toBeVisible();

  // A plain user does not see the user screen, and cannot open it.
  await expect(them.getByRole("link", { name: "Users" })).toHaveCount(0);
  await them.goto("/admin/users");
  await expect(them).toHaveURL(/\/$|\/p\//);
  await expect(them.getByRole("heading", { name: "Users" })).toHaveCount(0);
  await them.goto("/settings/security");
  await expect(them.getByRole("heading", { name: "Security" })).toBeVisible();
  await evidence(them, "security-settings");
  await context.close();

  // The admin resets their authenticator: their next sign-in starts enrolment again.
  await page.reload();
  await page.getByRole("button", { name: `Reset authenticator of ${username}` }).click();
  await page.getByRole("button", { name: "Reset authenticator", exact: true }).click();
  await expect(page.getByRole("row", { name: new RegExp(username) })).toContainText("No authenticator yet");
  await evidence(page, "users-after-mfa-reset");
});

test("an admin grants, changes and removes a user's access to a project from the user screen", async ({ page }) => {
  const seed = await seedProject("user-access");
  const admin = await sessionApi();
  const person = await createPerson(admin);
  const roleOf = async () => {
    const members = (await (await seed.api.get(`/api/projects/${seed.project.id}/members`)).json()) as { user_id: number; role: string }[];
    return members.find((m) => m.user_id === person.id)?.role ?? null;
  };
  const sees = async () =>
    ((await (await person.api.get("/api/projects")).json()) as { id: number }[]).some((p) => p.id === seed.project.id);
  try {
    await page.goto("/admin/users");
    await page.getByRole("button", { name: `Projects of ${person.username}` }).click();
    const dialog = page.getByRole("dialog", { name: `Projects of ${person.username}` });
    const select = dialog.getByLabel(`Role of ${person.username} in ${seed.project.name}`);
    await expect(select).toHaveValue("");
    expect(await sees()).toBe(false);

    await select.selectOption("editor");
    await expect.poll(roleOf).toBe("editor");
    expect(await sees()).toBe(true);
    await evidence(page, "users-project-access");

    await select.selectOption("reviewer");
    await expect.poll(roleOf).toBe("reviewer");

    await select.selectOption("");
    await expect.poll(roleOf).toBeNull();
    expect(await sees()).toBe(false);
  } finally {
    await retire(admin, person);
    await admin.dispose();
    await seed.cleanup();
  }
});
