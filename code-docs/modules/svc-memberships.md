---
title: "services/memberships.py"
summary: "Who belongs to a project (admin, editor, reviewer, auditor) and the per-board overrides."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-memberships", "memberships service"]
related: ["[[features/users-and-roles]]", "[[0004-authorize-with-two-role-levels]]", "[[svc-audit]]", "[[svc-boards]]", "[[svc-errors]]", "[[svc-events]]"]
source: ["backend/app/services/memberships.py"]
updated: 2026-11-14
---

# services/memberships.py

[Source](../../backend/app/services/memberships.py) · 218 lines

## Responsibility

Who belongs to a project (admin, editor, reviewer, auditor) and the per-board overrides.

## Key functions

| Name | What it does |
|---|---|
| `list_members` | Anyone who can see the project can see who is in it, and application admins (TT-026). |
| `member_candidates` | Active people who are not in the project yet: what a project admin may pick from. |
| `add_member` | Takes `project_id`, `data`. |
| `set_member_role` | Takes `project_id`, `user_id`, `role`. |
| `remove_member` | Takes `project_id`, `user_id`. |
| `set_board_member` | Give a project member a different role on one board (never admin). |
| `remove_board_member` | Takes `board_id`, `user_id`. |

## Events and history

Publishes `member.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/boards.py`, `api/projects.py`

## Uses

[audit](svc-audit.md), [boards](svc-boards.md), [errors](svc-errors.md), [events](svc-events.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [ADR-0004](../adr/0004-authorize-with-two-role-levels.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
