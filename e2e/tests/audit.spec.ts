import { expect, test } from "@playwright/test";
import { createPerson, retire } from "../auth";
import { evidence, runAccount, seedProject, sessionApi } from "../helpers";

test("auditors read everything and change nothing; the history says who did what", async ({ page, browser }) => {
  // TEST-TT-007-52 verifies REQ-TT-007-52 and TEST-TT-007-35 verifies REQ-TT-007-35 in the browser;
  // TEST-TT-007-49 verifies REQ-TT-007-49: the history names the person.
  const admin = await sessionApi();
  const seed = await seedProject("audit");
  const auditor = await createPerson(admin, "auditor");
  const plain = await createPerson(admin, "user");
  try {
    const id = await seed.task("Review the release notes", "Todo");

    // The task history names who created it.
    await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${id}`);
    // visible only: the Assignee picker (TT-041) lists the name as a hidden option too
    await expect(page.getByRole("dialog").getByText(runAccount().username).filter({ visible: true }).first()).toBeVisible();
    await evidence(page, "task-history-with-author");

    // An application auditor sees the project without being a member, read only.
    const ctx = await browser.newContext({ storageState: auditor.storageState, viewport: { width: 1440, height: 900 } });
    const view = await ctx.newPage();
    await view.goto(`/p/${seed.project.slug}`);
    await expect(view.getByText("Auditor: read only")).toBeVisible();
    expect((await auditor.api.post("/api/tasks", { data: { project_id: seed.project.id, title: "nope" } })).status()).toBe(403);
    expect((await auditor.api.post(`/api/tasks/${id}/comments`, { data: { body: "nope" } })).status()).toBe(403);

    await view.goto(`/p/${seed.project.slug}/settings#activity`);
    const feed = view.getByRole("list", { name: "Project activity" });
    await expect(feed.getByText(runAccount().username).first()).toBeVisible();
    await evidence(view, "project-activity");

    // ...and the security events: sign-ins, enrolments, account changes.
    await view.goto("/admin/security-events");
    const events = view.getByRole("list", { name: "Security events" });
    await expect(events.getByText(`${auditor.username} signed in`).first()).toBeVisible();
    await expect(events.getByText(`${auditor.username} set up an authenticator`).first()).toBeVisible();
    await evidence(view, "security-events");
    await ctx.close();

    // An ordinary user has no such page, and the API says so too.
    const other = await browser.newContext({ storageState: plain.storageState });
    const away = await other.newPage();
    await away.goto("/admin/security-events");
    await expect(away.getByRole("heading", { name: "Security events" })).toHaveCount(0);
    expect((await plain.api.get("/api/security-events")).status()).toBe(403);
    await other.close();
  } finally {
    await seed.cleanup();
    await retire(admin, auditor, plain);
    await admin.dispose();
  }
});
