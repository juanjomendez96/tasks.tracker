---
title: "services/projects.py"
summary: "Projects, their slugs and keys (`TT-` style key derived from the name), default columns, the personal project of a person (`ensure_personal`, made on first use) and the access list."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-projects", "projects service"]
related: ["[[features/projects-and-boards]]", "[[0012-personal-projects-are-visible-only-to-their-owner]]", "[[svc-common]]", "[[svc-errors]]", "[[svc-events]]", "[[svc-images]]"]
source: ["backend/app/services/projects.py"]
updated: 2026-11-14
---

# services/projects.py

[Source](../../backend/app/services/projects.py) · 293 lines

## Responsibility

Projects, their slugs and keys (`TT-` style key derived from the name), default columns, the personal project of a person (`ensure_personal`, made on first use) and the access list. `get_project` is the normal door; `get_project_for_access` is the one door that lets an application admin open a project's members but never its content.

## Key functions

| Name | What it does |
|---|---|
| `slugify` | Takes `value`. |
| `make_key` | "Tasks Tracker" -> TT, "Portfolio" -> POR; a number is added when the prefix is taken. |
| `personal_key` | "ana.garcia" -> ANAGARCI; a number is added when the key is taken (TT-041, D3). |
| `refuse_personal` | For what a personal project cannot do: share it, delete it (TT-041, ADR-0012). |
| `default_columns` |  |
| `annotate_roles` | Set `my_role` on each project (what the person may do there), for the UI. |
| `list_projects` | The projects the person can see. |
| `get_project` | Resolve by numeric id or slug. A project the person cannot see does not exist for them. `personal` is the caller's own personal project, mad |
| `get_project_for_access` | For managing who is in a project (TT-026, D1): application admins reach every project, member or not; anyone else needs to be its project ad |
| `ensure_personal` | The person's personal project, made the first time it is asked for (TT-041): "Personal", slug personal-<username>, a key from the username, |
| `access_list` | Every project and how many project admins it has: the Users page's projects (TT-026). |
| `seed_first_project` | The empty install's "Inbox" (a system action: nobody is acting, nobody is a member yet). |
| `create_project` | Only application admins create projects. A named first project admin must be an active user; without one the project starts with no members |
| `update_project` | Takes `project_id`, `data`. |
| `delete_project` | Takes `project_id`. |

## Events and history

Publishes `project.created`, `project.deleted`, `project.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`, `require_app_admin`, `visible_clause`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/me.py`, `api/projects.py`
- MCP tools in `mcp_server.py`
- services: [activity](svc-activity.md), [analytics](svc-analytics.md), [boards](svc-boards.md), [canvas](svc-canvas.md), [export](svc-export.md), [fields](svc-fields.md), [home](svc-home.md), [ideas](svc-ideas.md), [links](svc-links.md), [memberships](svc-memberships.md), [milestones](svc-milestones.md), [my_work](svc-my_work.md) and more

## Uses

[common](svc-common.md), [errors](svc-errors.md), [events](svc-events.md), [images](svc-images.md), [permissions](svc-permissions.md), [principal](svc-principal.md)

## Tests

- [`backend/tests/test_parallel.py`](../../backend/tests/test_parallel.py)
- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [projects-and-boards](../features/projects-and-boards.md)
- [ADR-0012](../adr/0012-personal-projects-are-visible-only-to-their-owner.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
