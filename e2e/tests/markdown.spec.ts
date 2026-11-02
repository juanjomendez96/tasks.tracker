import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

let seed: Seed;
let taskId: number;

const description = [
  "## Roles",
  "",
  "| Role | Can |",
  "|---|---|",
  "| **admin** | manage users |",
  "| auditor | read everything |",
  "",
  "~~Email sign-in~~ is out of scope.",
  "",
  "- [x] QR enrolment",
  "- [ ] Recovery codes",
  "",
  "Spec: https://example.com/rfc6238",
].join("\n");

test.beforeAll(async () => {
  seed = await seedProject("markdown");
  taskId = await seed.task("Markdown everywhere", Object.keys(seed.columns)[0], { description });
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("descriptions render GitHub-flavoured markdown: tables, strikethrough, task lists, links", async ({ page }) => {
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  const dialog = page.getByRole("dialog");

  const table = dialog.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Role" })).toBeVisible();
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(table.getByRole("cell", { name: "admin" }).locator("strong")).toBeVisible();
  await expect(dialog.getByText("| Role | Can |")).toHaveCount(0); // no raw pipes left

  await expect(dialog.locator("del", { hasText: "Email sign-in" })).toBeVisible();
  await expect(dialog.getByRole("checkbox")).toHaveCount(2);
  await expect(dialog.getByRole("checkbox").first()).toBeChecked();
  const bullet = await dialog.locator(".task-list-item").first().evaluate((li) => getComputedStyle(li).listStyleType);
  expect(bullet).toBe("none"); // a checkbox, not a bullet and a checkbox
  await expect(dialog.getByRole("link", { name: "https://example.com/rfc6238" })).toBeVisible();
  await evidence(page, "markdown-table");
});
