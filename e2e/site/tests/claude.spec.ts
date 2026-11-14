import { type Page, expect, test } from "@playwright/test";
import { evidence } from "../../helpers";

// "Claude at work" in a browser: REQ-TT-077-06 and the reduced-motion half of -12.
const terminal = (page: Page) => page.getByRole("log", { name: "Claude session" });
const lane = (page: Page, name: string) => page.getByRole("region", { name: "Mini board" }).getByRole("group", { name });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await terminal(page).scrollIntoViewIfNeeded();
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: nothing runs until the visitor presses Play", async ({ page }) => {
  await page.waitForTimeout(1500);
  await expect(terminal(page).locator("[data-line]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: Step runs one call and the board changes with it", async ({ page }) => {
  await page.getByRole("button", { name: "Step" }).click();
  await expect(terminal(page)).toContainText('create_task(title="Write the press kit", column="Backlog")');
  await expect(lane(page, "Backlog").getByText("Write the press kit")).toBeVisible();
  await page.getByRole("button", { name: "Step" }).click();
  await expect(terminal(page)).toContainText('move_task(task_id="MER-016", column="In Progress")');
  await expect(lane(page, "In Progress").getByText("Write the press kit")).toBeVisible();
  await expect(lane(page, "Backlog").getByText("Write the press kit")).toHaveCount(0);
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: Play runs the whole session, shows the refusal, and ends in Done", async ({ page }) => {
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(terminal(page)).toContainText("Can't move MER-016 to Done: add an output");
  await evidence(page, "site-demo-mid-script");
  await expect(lane(page, "Done").getByText("Write the press kit")).toBeVisible({ timeout: 15_000 });
  await expect(terminal(page).locator("[data-line]")).toHaveCount(6);
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible(); // finished: Play again
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: Pause stops the session and Step continues it", async ({ page }) => {
  await page.getByRole("button", { name: "Play" }).click();
  await expect(terminal(page).locator("[data-line]")).toHaveCount(1);
  await page.getByRole("button", { name: "Pause" }).click();
  const n = await terminal(page).locator("[data-line]").count();
  await page.waitForTimeout(1600);
  await expect(terminal(page).locator("[data-line]")).toHaveCount(n);
  await page.getByRole("button", { name: "Step" }).click();
  await expect(terminal(page).locator("[data-line]")).toHaveCount(n + 1);
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: Restart clears the terminal and puts the board back", async ({ page }) => {
  await page.getByRole("button", { name: "Step" }).click();
  await page.getByRole("button", { name: "Step" }).click();
  await page.getByRole("button", { name: "Restart" }).click();
  await expect(terminal(page).locator("[data-line]")).toHaveCount(0);
  await expect(page.getByText("Write the press kit")).toHaveCount(0);
  await expect(lane(page, "Backlog").locator("article")).toHaveCount(2);
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: the visitor's own move and Claude's steps share the board", async ({ page }) => {
  await page.getByLabel("Move “Interview three pilot customers” to column").selectOption({ label: "Review" });
  await page.getByRole("button", { name: "Step" }).click();
  await expect(lane(page, "Review").getByText("Interview three pilot customers")).toBeVisible();
  await expect(lane(page, "Backlog").getByText("Write the press kit")).toBeVisible();
});

test("TEST-TT-077-06 verifies REQ-TT-077-06: the terminal fades its top edge instead of clipping a line", async ({ page }) => {
  const fade = await terminal(page).evaluate((el) => {
    const cs = getComputedStyle(el, "::before");
    return { position: cs.position, content: cs.content };
  });
  expect(fade.position).toBe("sticky");
  expect(fade.content).not.toBe("none");
});
