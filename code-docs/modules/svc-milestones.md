---
title: "services/milestones.py"
summary: "Milestones of a project"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-milestones", "milestones service"]
related: ["[[features/roadmap]]", "[[svc-common]]", "[[svc-dates]]", "[[svc-errors]]", "[[svc-events]]"]
source: ["backend/app/services/milestones.py"]
updated: 2026-11-14
---

# services/milestones.py

[Source](../../backend/app/services/milestones.py) · 143 lines

## Responsibility

Milestones of a project: a name, a target date and the tasks that belong to it.

Everything here is for project admins (REQ-TT-010-23); everyone who can read a task still sees
its milestone, because the task carries it.

## Key functions

| Name | What it does |
|---|---|
| `project_for_admin` | The project, if the person is one of its admins (404 when they cannot see it at all). |
| `get_milestone` | Takes `milestone_id`. |
| `list_milestones` | Takes `project_ref`. |
| `create_milestone` | Takes `project_ref`, `data`. |
| `update_milestone` | Takes `milestone_id`, `data`. |
| `delete_milestone` | The tasks stay: the database sets their milestone to null. |
| `resolve` | A milestone of the project by id or by its name (which must match exactly one). |
| `for_task` | The milestone to put a task in: project admins only (REQ-TT-010-08), and it must belong to the task's project (REQ-TT-010-06). |

## Events and history

Publishes `milestone.created`, `milestone.deleted`, `milestone.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/milestones.py`
- MCP tools in `mcp_server.py`
- services: [roadmap](svc-roadmap.md), [tasks](svc-tasks.md)

## Uses

[common](svc-common.md), [dates](svc-dates.md), [errors](svc-errors.md), [events](svc-events.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_milestones.py`](../../backend/tests/test_milestones.py)

## See also

- Feature guide: [roadmap](../features/roadmap.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
