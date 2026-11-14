---
title: "Assignee and personal projects"
summary: "One assignee per task, who must be able to write on the board, and a private Personal project for every person that nobody else can see."
type: "feature"
tags: ["feature", "assignee", "personal"]
aliases: ["TT-041", "ADR-0012", "personal"]
related: ["[[features/home]]", "[[features/users-and-roles]]", "[[features/views-and-filters]]", "[[svc-my_work]]", "[[svc-permissions]]", "[[svc-projects]]", "[[svc-tasks]]", "[[ui-me]]", "[[ui-board]]", "[[0012-personal-projects-are-visible-only-to-their-owner]]"]
source: ["backend/app/services/my_work.py", "backend/app/services/permissions.py", "backend/app/services/projects.py", "backend/app/api/me.py", "frontend/src/features/me/PersonalRedirect.tsx"]
updated: 2026-11-14
---

# Assignee and personal projects

## What it does

A task can be assigned to one person: in the task dialog, pick **Assignee** among the board's editors and
admins (or **Unassigned**). The card shows their initials, and the history says who assigned whom. Someone
who later loses access stays assigned, marked **no access**. On a board, the **Assignee** filter shows
tasks assigned to you, to nobody, or to a username in the URL (`?assignee=ana.garcia`), and can be saved
as a view.

Each person has a **Personal** board (sidebar → **Personal**) for private to-dos. Nobody else can see it,
not even application admins or auditors. It has no members and cannot be deleted; you manage its columns,
fields and tags as its project admin. Claude reaches it with `project: "personal"`.

## How it works

- **Assignee.** `Task.assignee_id` (one, optional) must be someone who may write on the task's board (`permissions.writers`); one `Invalid` message covers every refusal. A person who loses access stays assigned, flagged `assignee_access: false` (set by `links.annotate`). Each change is an `assigned` history row. REST takes `assignee_id`; MCP takes a username, `"me"` or `""`.
- **Personal project.** `Project.personal_owner_id` (unique) marks a person's personal project. `permissions.project_role` makes the owner its admin and nobody else anything, application admins and auditors included, with no membership row. [`projects`](../modules/svc-projects.md)`.ensure_personal` makes it on first use; the reference `personal` always means the caller's own, and normal projects cannot take that slug. It has no members, board roles, delete, archive or People ([ADR-0012](../adr/0012-personal-projects-are-visible-only-to-their-owner.md)).
- **Rule.** Never add a membership row for a personal project, and never filter personal projects outside `permissions.py`.
- **My work.** [`my_work`](../modules/svc-my_work.md) (`GET /api/me/tasks`, MCP `list_my_tasks`): tasks assigned to me in projects I can see now, plus my personal tasks, each with `refused` (column rules). [Home](home.md) shows it.
- **Filter.** The board filter `assignee` (`me`, `none` or a username) goes through `matches(task, f, defs, me)` in `lib/filters.ts` and can be saved in a view.

## Source and tests

Source:

- [`backend/app/services/my_work.py`](../../backend/app/services/my_work.py)
- [`backend/app/services/permissions.py`](../../backend/app/services/permissions.py)
- [`backend/app/services/projects.py`](../../backend/app/services/projects.py)
- [`backend/app/api/me.py`](../../backend/app/api/me.py)
- [`frontend/src/features/me/PersonalRedirect.tsx`](../../frontend/src/features/me/PersonalRedirect.tsx)

Module pages: [my_work](../modules/svc-my_work.md), [permissions](../modules/svc-permissions.md), [projects](../modules/svc-projects.md), [tasks](../modules/svc-tasks.md), [ui me](../modules/ui-me.md), [ui board](../modules/ui-board.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Tasks* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_assignee.py`](../../backend/tests/test_assignee.py)
- [`backend/tests/test_personal_project.py`](../../backend/tests/test_personal_project.py)
- [`backend/tests/test_my_work.py`](../../backend/tests/test_my_work.py)
- [`e2e/tests/assignee.spec.ts`](../../e2e/tests/assignee.spec.ts)

Decisions: [ADR-0012](../adr/0012-personal-projects-are-visible-only-to-their-owner.md).

See also: [home](home.md), [users-and-roles](users-and-roles.md), [views-and-filters](views-and-filters.md).
