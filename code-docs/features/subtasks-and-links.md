---
title: "Subtasks and linked tasks"
summary: "One level of subtasks under a task, and typed links between tasks of one project (blocks, caused by, relates to) that mark a task as blocked."
type: "feature"
tags: ["feature", "tasks", "links"]
aliases: ["TT-010", "links", "subtasks"]
related: ["[[features/tasks]]", "[[features/analytics]]", "[[svc-links]]", "[[svc-tasks]]", "[[ui-board]]"]
source: ["backend/app/services/links.py", "backend/app/api/links.py", "backend/app/services/tasks.py", "frontend/src/features/board/TaskSubtasks.tsx", "frontend/src/features/board/TaskLinksEditor.tsx"]
updated: 2026-11-14
---

# Subtasks and linked tasks

## What it does

![A task blocked by another task, with its linked tasks](../assets/subtasks.png)

A task can have subtasks (one level). Each one is a task in its own right: its own key, card (marked
with its parent's key), priority, due date, tags, description, output, pull requests, links and comments.
The parent's card shows `done/total`, and its dialog lists the subtasks with the same facts a card shows,
and a small form to add one.

## How it works

- **Subtasks.** `Task.parent_id`. One level only (a subtask cannot have subtasks and a task with subtasks cannot become one), same project, any board; each subtask has its own key and column. Deleting the parent keeps its subtasks as normal tasks (`ON DELETE SET NULL`). Nothing completes the parent automatically.
- **Counts.** `links.annotate()` sets `Task.link_count`, `Task.blocked`, `Task.subtask_count`, `subtasks_done` (done = in a done column) and `parent_key` on board and task responses; they are transient attributes, not columns. `GET /tasks/{id}/subtasks` returns `SubtaskOut` (the task plus its board and column) so the parent's dialog shows a card's worth of facts per row.
- **Links.** [`links`](../modules/svc-links.md) stores a relationship once as `source -> target` with a canonical type (`TaskLink`). The API speaks in perspective kinds (`blocked_by`, `caused_by`, ...) that map to a stored type, swapping source and target when needed. Links stay within one project and never point to the task itself; `relates_to` is symmetric (one row per pair).
- **History.** A link is recorded on both tasks, each in its own wording. Blocked intervals feed the Analytics Blockers tab.
- **UI.** `TaskSubtasks.tsx` and `TaskLinksEditor.tsx` in the task dialog; each add and remove is saved at once, since a link is its own record.

## Source and tests

Source:

- [`backend/app/services/links.py`](../../backend/app/services/links.py)
- [`backend/app/api/links.py`](../../backend/app/api/links.py)
- [`backend/app/services/tasks.py`](../../backend/app/services/tasks.py)
- [`frontend/src/features/board/TaskSubtasks.tsx`](../../frontend/src/features/board/TaskSubtasks.tsx)
- [`frontend/src/features/board/TaskLinksEditor.tsx`](../../frontend/src/features/board/TaskLinksEditor.tsx)

Module pages: [links](../modules/svc-links.md), [tasks](../modules/svc-tasks.md), [ui board](../modules/ui-board.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Links and comments* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_links.py`](../../backend/tests/test_links.py)
- [`backend/tests/test_subtasks.py`](../../backend/tests/test_subtasks.py)
- [`e2e/tests/subtasks.spec.ts`](../../e2e/tests/subtasks.spec.ts)

See also: [tasks](tasks.md), [analytics](analytics.md).
