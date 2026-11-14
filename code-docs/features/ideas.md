---
title: "Ideas"
summary: "Ideas belong to a project, have an inventor and a status, show as a list or a status board, and are promoted onto a board as one task or several."
type: "feature"
tags: ["feature", "ideas"]
aliases: ["TT-047", "TT-058", "TT-063", "TT-070", "ideas"]
related: ["[[features/customisation]]", "[[features/canvas]]", "[[features/home]]", "[[svc-ideas]]", "[[svc-fields]]", "[[svc-images]]", "[[ui-ideas]]", "[[0016-idea-fields-share-field-definitions]]"]
source: ["backend/app/services/ideas.py", "backend/app/api/ideas.py", "frontend/src/features/ideas/IdeaDialog.tsx", "frontend/src/features/ideas/Ideas.tsx", "frontend/src/features/ideas/IdeasBoard.tsx", "frontend/src/features/ideas/status.tsx"]
updated: 2026-11-14
---

# Ideas

## What it does

![The ideas status board](../assets/ideas-board.png)

Ideas belong to a project and capture the problem, expected outcome, impact and effort (1-5) and links.
A new idea only asks for a title and a project. It then opens in the same large dialog as a task, where
you click any part (title, problem, outcome, notes, status, scores, tags, links) to change it in place.

- **Status at a glance**: every idea has a coloured badge (New, Exploring, Turned into tasks, Discarded).
  The badge is a menu: pick another status without opening the idea. Picking **Turned into tasks** opens
  Make tasks, and moving an idea out of it asks first (its tasks stay).
- **Tabs with counts**: Open (new and exploring, the default), New, Exploring, Turned into tasks,
  Discarded and All, each with how many ideas it holds.
- **Board**: switch from List to Board for one column per status, and drag an idea to change its status.
  On a phone it shows one status at a time, with a picker on each card.
- **Progress**: an idea turned into tasks shows "3 tasks · 2 done" with a link to each task, and its badge
  reads **Done** once all of them are in a done column (its status stays Turned into tasks).
- **Custom fields**: the project's fields that apply to ideas (Settings → Custom fields) show under
  **Details** in the idea's right rail, click to edit, with the same types as a task's. Claude sets them
  with `fields` on `add_idea` and `update_idea`.
- **Make tasks** puts an idea on a board of its project as one task, or splits it into several. Values of
  fields that apply to tasks and ideas are copied to the new tasks.
- **Quick wins first** sorts high impact / low effort to the top. Filter by tag or by inventor.

## How it works

- **Model.** [`ideas`](../modules/svc-ideas.md): an `Idea` always belongs to a project and is promoted onto a board (`promote_idea`: one task, or several via `titles`); `Task.idea_id` links back. There is no `promoted_task_id`. An idea's number is its `id`, shown as `#<id>`; there is no per-project counter.
- **Inventor.** `Idea.inventor_id` defaults to the creator (REST, MCP, canvas note to idea) and must be a member of the project, any role (`permissions.readers`). A lost inventor stays, flagged `inventor_access: false` (`ideas.annotate`); each change is an `inventor_changed` activity row. REST lists candidates at `GET /ideas/{id}/inventors`; MCP takes a username, `"me"` or `""`.
- **Status.** `features/ideas/status.tsx` holds the labels and badge tokens (text always `ink` on a 16% tint over `surface`, checked per theme by `tests/test_idea_status_contrast.py`) and `useStatusChange`, the one way the badge menu, the board drop and the phone picker change a status. Turned into tasks opens Make tasks and changes nothing until tasks are made. The Done badge is computed from `IdeaOut.tasks` and `tasks_done` (one query, `ideas._progress`), never stored.
- **Counts.** Tabs show `GET /ideas/counts` (same access and `tag`/`inventor` filters as the list, on the server). `view=board` is `IdeasBoard.tsx` (dnd-kit).
- **Custom fields.** Field definitions with `applies_to` `ideas` or `both` give ideas their own `Idea.fields` ([ADR-0016](../adr/0016-idea-fields-share-field-definitions.md)); promoting an idea copies the `both` values that still validate (`fields.copyable`). Ideas are not filtered by field.
- **Scope.** `/p/:slug/ideas` shows one project's ideas, `/ideas` every project's; on a project route the queries wait for the project's id.
- **Dialog.** `IdeaDialog.tsx` uses the same click-to-edit pattern and layout as the task dialog; a new idea only asks for a title and a project.

## Source and tests

Source:

- [`backend/app/services/ideas.py`](../../backend/app/services/ideas.py)
- [`backend/app/api/ideas.py`](../../backend/app/api/ideas.py)
- [`frontend/src/features/ideas/IdeaDialog.tsx`](../../frontend/src/features/ideas/IdeaDialog.tsx)
- [`frontend/src/features/ideas/Ideas.tsx`](../../frontend/src/features/ideas/Ideas.tsx)
- [`frontend/src/features/ideas/IdeasBoard.tsx`](../../frontend/src/features/ideas/IdeasBoard.tsx)
- [`frontend/src/features/ideas/status.tsx`](../../frontend/src/features/ideas/status.tsx)

Module pages: [ideas](../modules/svc-ideas.md), [fields](../modules/svc-fields.md), [images](../modules/svc-images.md), [ui ideas](../modules/ui-ideas.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Ideas* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_ideas.py`](../../backend/tests/test_ideas.py)
- [`backend/tests/test_idea_fields.py`](../../backend/tests/test_idea_fields.py)
- [`backend/tests/test_idea_inventor.py`](../../backend/tests/test_idea_inventor.py)
- [`backend/tests/test_idea_status.py`](../../backend/tests/test_idea_status.py)
- [`backend/tests/test_mcp_idea_fields.py`](../../backend/tests/test_mcp_idea_fields.py)
- [`e2e/tests/ideas.spec.ts`](../../e2e/tests/ideas.spec.ts)
- [`e2e/tests/ideas-scope.spec.ts`](../../e2e/tests/ideas-scope.spec.ts)
- [`e2e/tests/idea-board.spec.ts`](../../e2e/tests/idea-board.spec.ts)
- [`e2e/tests/idea-fields.spec.ts`](../../e2e/tests/idea-fields.spec.ts)
- [`e2e/tests/idea-inventor.spec.ts`](../../e2e/tests/idea-inventor.spec.ts)
- [`e2e/tests/idea-number.spec.ts`](../../e2e/tests/idea-number.spec.ts)
- [`e2e/tests/idea-status.spec.ts`](../../e2e/tests/idea-status.spec.ts)
- [`tests/test_idea_status_contrast.py`](../../tests/test_idea_status_contrast.py)

Decisions: [ADR-0016](../adr/0016-idea-fields-share-field-definitions.md).

See also: [customisation](customisation.md), [canvas](canvas.md), [home](home.md).
