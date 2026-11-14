---
title: "Tasks and the task dialog"
summary: "Tasks with keys like TT-001, priority, dates, tags, output, pull requests and a click-to-edit dialog where every change is one PATCH and one history row."
type: "feature"
tags: ["feature", "tasks"]
aliases: ["TT-001", "task dialog", "task keys"]
related: ["[[features/subtasks-and-links]]", "[[features/comments-and-mentions]]", "[[features/images-and-drafts]]", "[[features/assignee-and-personal-projects]]", "[[features/customisation]]", "[[svc-tasks]]", "[[svc-dates]]", "[[svc-activity]]", "[[svc-fields]]", "[[ui-board]]"]
source: ["backend/app/services/tasks.py", "backend/app/api/tasks.py", "backend/app/services/dates.py", "frontend/src/features/board/TaskDialog.tsx", "frontend/src/features/board/Inline.tsx", "frontend/src/features/board/TaskCard.tsx"]
updated: 2026-11-14
---

# Tasks and the task dialog

## What it does

![The task dialog](../assets/task-dialog.png)

### Task keys

Each task has a key such as `TT-001`. It is the project's key plus a number that counts per project,
across all its boards. Set the key in the project's settings. Claude and the search box accept keys too,
also as `tt-1` or `tt001`.

### The task dialog

A task opens in one dialog with no edit mode. Click the title, a badge (column, priority, start date,
due date, milestone, tags), the description, the output or any other part and change it in place. Every
change is saved at once and shows up in the task's **history** on the right, together with who created it
and its pull requests.

Besides the description, a task has:

- **Start**: an optional start date. The task's bar on the roadmap begins there. A start date cannot be
  after the due date, and start, due and milestone dates lie between 1900 and 2199 (so a mistyped year is
  refused rather than stretching the roadmap).
- **Milestone**: the one milestone of the project the task belongs to, such as a release. Project admins
  choose it. Everyone else sees it as read-only text.
- **Output**: what the work produced, in markdown.
- **Pull requests**: links, shown as `owner/repo#12`.
- **Linked tasks**: relates to, blocks / is blocked by, causes / is caused by, duplicates and follows up,
  between any two tasks of the same project. You link once and the other task shows the inverse. A task
  whose blocker is not in a done column gets a red **Blocked** badge.

Cards show indicators for pull requests, links and output.

## How it works

- **Keys.** `Project.key` plus `Task.number`, a per-project counter (`Project.task_counter`) handed out atomically in `create_task` and never reused after a delete. The key is computed (`Task.key`, through the always-joined `Task.project`), so renaming a project key renames every task. REST paths use the numeric `id`; MCP tools and the search box also accept keys (`tasks.resolve_id`, `tasks.key_condition`): `TT-31`, `tt-031` and `tt031` (the last only when the project key ends in a letter).
- **Service.** [`tasks`](../modules/svc-tasks.md) creates, updates, moves and deletes tasks. `update_task` records only fields that really changed; `fields` merges and a null value clears a key; unknown custom field keys are an error. Dates go through [`dates`](../modules/svc-dates.md) (between 1900 and 2199).
- **Fields of a task.** `output` (markdown result), `pull_requests` (http(s) URLs; `add_pull_request` appends, `update_task` replaces), `tags` (plain `text[]`; colours in `Tag`), `start_date`, `due_date`, `milestone`, and custom `fields` (JSONB, validated by [`fields`](../modules/svc-fields.md)).
- **History.** Each change is an `ActivityLog` row read back by `GET /tasks/{id}/activity`; `tasks.list_activity` turns rows into sentences. New events go through `events.record` with a payload `_summary` knows how to read.
- **Click to edit.** `TaskDialog.tsx` has no edit mode: every element is click-to-edit in place (`Inline.tsx`: `InlineText`, `InlineMarkdown`, `PickBadge`, `InlineAdd`) and each change is one `PATCH` of just that field. Left: title, description, output, subtasks, linked tasks, comments. Right rail: properties, pull requests, custom fields, creator, history. New properties follow the same pattern. The dialog uses the near-full-screen `xl` size.
- **Live updates.** `task.created|updated|moved|deleted` events refresh every open board and dialog.

## Source and tests

Source:

- [`backend/app/services/tasks.py`](../../backend/app/services/tasks.py)
- [`backend/app/api/tasks.py`](../../backend/app/api/tasks.py)
- [`backend/app/services/dates.py`](../../backend/app/services/dates.py)
- [`frontend/src/features/board/TaskDialog.tsx`](../../frontend/src/features/board/TaskDialog.tsx)
- [`frontend/src/features/board/Inline.tsx`](../../frontend/src/features/board/Inline.tsx)
- [`frontend/src/features/board/TaskCard.tsx`](../../frontend/src/features/board/TaskCard.tsx)

Module pages: [tasks](../modules/svc-tasks.md), [dates](../modules/svc-dates.md), [activity](../modules/svc-activity.md), [fields](../modules/svc-fields.md), [ui board](../modules/ui-board.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Tasks* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_api.py`](../../backend/tests/test_api.py)
- [`backend/tests/test_keys.py`](../../backend/tests/test_keys.py)
- [`backend/tests/test_start_date.py`](../../backend/tests/test_start_date.py)
- [`backend/tests/test_date_range.py`](../../backend/tests/test_date_range.py)
- [`backend/tests/test_mcp_tasks.py`](../../backend/tests/test_mcp_tasks.py)
- [`e2e/tests/task-dialog.spec.ts`](../../e2e/tests/task-dialog.spec.ts)
- [`e2e/tests/url-filters.spec.ts`](../../e2e/tests/url-filters.spec.ts)
- [`e2e/tests/markdown.spec.ts`](../../e2e/tests/markdown.spec.ts)

See also: [subtasks-and-links](subtasks-and-links.md), [comments-and-mentions](comments-and-mentions.md), [images-and-drafts](images-and-drafts.md), [assignee-and-personal-projects](assignee-and-personal-projects.md), [customisation](customisation.md).
