import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

let seed: Seed;
let taskId: number;

test.beforeAll(async () => {
  seed = await seedProject("comments");
  taskId = await seed.task("Ship the importer", Object.keys(seed.columns)[1]);
  // Something Claude wrote earlier, over the API, as a session would over MCP.
  await seed.api.post(`/api/tasks/${taskId}/comments`, { data: { body: "Session `abc123` found the **root cause**." } });
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("comments are written in the task dialog, kept in order and can be deleted", async ({ page }) => {
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  const dialog = page.getByRole("dialog");
  const thread = dialog.getByRole("region", { name: "Comments" });

  await expect(thread.getByText("root cause")).toBeVisible();

  await thread.getByLabel("Write a comment").fill("Shipping it on **Friday**.");
  await thread.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(thread.locator("strong", { hasText: "Friday" })).toBeVisible();
  await expect(thread.getByLabel("Write a comment")).toHaveValue("");
  await page.setViewportSize({ width: 1440, height: 1250 }); // the whole dialog in one shot
  await evidence(page, "task-comments");
  await page.setViewportSize({ width: 1440, height: 900 });

  const items = thread.getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText("root cause");
  await expect(items.last()).toContainText("You");

  await dialog.getByRole("complementary").getByText("Added a comment").first().waitFor();

  await items.last().getByRole("button", { name: "Delete comment" }).click();
  await expect(items).toHaveCount(1);
  const left = await (await seed.api.get(`/api/tasks/${taskId}/comments`)).json();
  expect(left.map((c: { author: string }) => c.author)).toEqual(["user"]); // Claude's note is still there
});
