---
title: "services/permissions.py"
summary: "The only place that decides who may do what."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-permissions", "permissions service"]
related: ["[[features/users-and-roles]]", "[[0004-authorize-with-two-role-levels]]", "[[svc-errors]]", "[[svc-principal]]"]
source: ["backend/app/services/permissions.py"]
updated: 2026-11-14
---

# services/permissions.py

[Source](../../backend/app/services/permissions.py) · 215 lines

## Responsibility

The only place that decides who may do what.

Roles, from least to most: auditor (read), reviewer (read and comment), editor (change content),
admin (administer the project and its members). A person has a role per project from a membership;
a board membership replaces it on that board only. An application auditor is an auditor of every
project without any stored row. Nobody else sees a project they are not a member of, not even an
application admin: for them it does not exist.

## Key functions

| Name | What it does |
|---|---|
| `require_app_admin` |  |
| `require_not_auditor` | For things that belong to no project (Claude session logs): auditors only read. |
| `visible_clause` | `column IN visible projects`, for filtering rows that carry a project id. |
| `project_role` | The person's role in a project: the owner's admin role on a personal project (nobody else's), else their membership, else auditor for applic |
| `role_for` | The role on a board: the board override if there is one, else the project role. (A personal project has no board roles: the members service |
| `authorize` | Return the role if it allows `action`. `missing` is the not-found message the caller would give for a thing that does not exist: a project t |
| `can_see` | Whether the person may see the project right now. |
| `visible_projects` | Of these projects, those the person can see right now, in a fixed number of queries (a live stream checks each batch of events with it, TT-0 |
| `writers` | The people who may write on a board (TT-041: who can be assigned there). On a personal project only its owner; elsewhere the project role, r |
| `readers` | The members of a project, any role (TT-047: who can be an idea's inventor). On a personal project only its owner. Application auditors witho |
| `who_can_see` | Of (project id, user id) pairs, those whose person can see the project right now: an enabled account and a role there (`project_role`'s rule |

## Events and history

Publishes no SSE event of its own.

## Permissions

This is the module that decides. Roles from least to most: auditor, reviewer, editor, admin; a board membership replaces the project role on that board only.

## Used by

- REST routers: `api/events.py`
- services: [activity](svc-activity.md), [analytics](svc-analytics.md), [boards](svc-boards.md), [canvas](svc-canvas.md), [column_rules](svc-column_rules.md), [fields](svc-fields.md), [home](svc-home.md), [ideas](svc-ideas.md), [links](svc-links.md), [milestones](svc-milestones.md), [my_work](svc-my_work.md), [notifications](svc-notifications.md) and more

## Uses

[errors](svc-errors.md), [principal](svc-principal.md)

## Tests

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)
- [`backend/tests/test_personal_project.py`](../../backend/tests/test_personal_project.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [ADR-0004](../adr/0004-authorize-with-two-role-levels.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
