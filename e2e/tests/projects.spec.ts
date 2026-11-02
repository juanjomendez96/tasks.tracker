import { expect, test } from "@playwright/test";
import { apiContext, evidence } from "../helpers";

test("creating a project from the modal, then deleting it from settings", async ({ page }) => {
  const name = `E2E project ${Date.now().toString(36)}`;
  const api = await apiContext();

  await page.goto("/");
  await page.getByRole("button", { name: /new project|create a project/i }).first().click();
  const modal = page.getByRole("dialog", { name: "New project" });
  await modal.getByPlaceholder(/Portfolio site/).fill(name);
  await evidence(page, "new-project-modal");
  await modal.getByRole("button", { name: /create/i }).click();
  await expect(modal).toBeHidden();

  // "/" redirects to an existing project, so wait for the new one by name rather than by URL.
  const created = await expect
    .poll(async () => ((await (await api.get("/api/projects")).json()) as { name: string; slug: string }[]).find((p) => p.name === name))
    .toBeTruthy()
    .then(async () => ((await (await api.get("/api/projects")).json()) as { name: string; slug: string }[]).find((p) => p.name === name)!);
  const slug = created.slug;
  await page.goto(`/p/${slug}/settings`);
  await expect(page.getByRole("tab").first()).toBeVisible();
  await evidence(page, "settings-tabs");

  // Remove it through the confirmation dialog, which needs the project name typed in.
  await page.getByRole("tab", { name: "Delete project" }).click();
  await page.getByRole("button", { name: /delete project…/i }).click();
  const confirm = page.getByRole("dialog", { name: /delete/i });
  const button = confirm.getByRole("button", { name: "Delete project", exact: true });
  await expect(button).toBeDisabled();
  await confirm.getByRole("textbox").fill(name);
  await evidence(page, "delete-project-confirmation");
  await button.click();

  await expect
    .poll(async () => ((await (await api.get("/api/projects")).json()) as { name: string }[]).some((p) => p.name === name))
    .toBe(false);
  await api.dispose();
});
