import { expect, test } from "@playwright/test";
import { adminAccount } from "../auth";
import { evidence } from "../helpers";
import { totpCode } from "../totp";

// These tests start signed out.
test.use({ storageState: { cookies: [], origins: [] } });

test("RFC 6238 test vector: the helper computes what an authenticator app shows", () => {
  // TEST-TT-007-19 verifies REQ-TT-007-19 (the same vector the backend test uses).
  expect(totpCode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000)).toBe("287082");
});

test("signing in asks for a password and then for an authenticator code", async ({ page }) => {
  // TEST-TT-007-06 verifies REQ-TT-007-06: the password alone opens nothing.
  const admin = adminAccount();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await evidence(page, "sign-in-password");

  await page.getByLabel("Username").fill(admin.username);
  await page.getByLabel("Password").fill("not the password at all");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid username or password");

  await page.getByLabel("Password").fill(admin.password);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Your authenticator code" })).toBeVisible();
  await expect(page.getByRole("link", { name: /new project/i })).toHaveCount(0); // still signed out
  await evidence(page, "sign-in-code");

  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("not valid");

  // The next 30 s step is accepted (one step of drift) and is later than any a setup used.
  await page.getByLabel("6-digit code").fill(totpCode(admin.totpSecret, Date.now(), 1));
  await page.getByRole("button", { name: "Sign in" }).click();
  const account = page.getByRole("button", { name: `Account and theme: ${admin.username}` });
  await expect(account).toBeVisible();
  await evidence(page, "signed-in");

  // Sign out lives in the user menu (TT-040).
  await account.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
