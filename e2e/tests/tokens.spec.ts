import { expect, test } from "@playwright/test";
import { request } from "@playwright/test";
import { evidence } from "../helpers";

test("a personal token is shown once, works as the user, and stops working when revoked", async ({ page, baseURL }) => {
  // TEST-TT-007-43 verifies REQ-TT-007-43 in the browser; TEST-TT-007-44 verifies REQ-TT-007-44.
  await page.goto("/settings/security");
  const name = `e2e token ${Date.now().toString(36)}`;
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Create token" }).click();
  const shown = page.getByLabel("New token");
  await expect(shown).toBeVisible();
  const token = (await shown.textContent())!.trim();
  expect(token).toMatch(/^tt_/);
  await evidence(page, "token-created");

  const api = await request.newContext({ baseURL, extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
  expect((await api.get("/api/projects")).status()).toBe(200);
  expect((await api.post("/api/tokens", { data: { name: "again" } })).status()).toBe(403); // a token cannot mint tokens

  await page.getByRole("button", { name: "I have saved it" }).click();
  await expect(page.getByLabel("New token")).toHaveCount(0); // gone for good
  await page.reload();
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.getByText(token)).toHaveCount(0);
  await page.getByRole("button", { name: `Revoke ${name}` }).click();
  await expect(page.getByText("Revoked")).toBeVisible();
  await evidence(page, "token-revoked");
  expect((await api.get("/api/projects")).status()).toBe(401);
  await api.dispose();
});
