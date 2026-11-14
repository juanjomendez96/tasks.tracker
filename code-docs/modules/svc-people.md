---
title: "services/people.py"
summary: "Per-person figures for the Analytics People tab (TT-024)."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-people", "people service"]
related: ["[[features/analytics]]", "[[svc-analytics]]", "[[svc-errors]]", "[[svc-principal]]", "[[svc-projects]]"]
source: ["backend/app/services/people.py"]
updated: 2026-11-14
---

# services/people.py

[Source](../../backend/app/services/people.py) · 308 lines

## Responsibility

Per-person figures for the Analytics People tab (TT-024). Read only; nothing is written.

Who sees what is decided here, not in the router or the page:
- project admins only: one row per person with activity in the window or a membership, and Claude;
- everyone else, members included, gets 404, as for the rest of Analytics (TT-036 reverses TT-024's
  own-row view);
- the project's `people_metrics` setting off: nobody (404).

## Key functions

| Name | What it does |
|---|---|
| `class Figures` |  |
| `class Row` | One activity row of a task, reduced to what attribution needs. |
| `figures` | Figures per person (user id) and for Claude, and whether there is a review column. |
| `people` | The People tab: every member and active person, then Claude (project admins only). |
| `items_for` | The tasks behind one person's number, under the same rules as the numbers. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/analytics.py`
- MCP tools in `mcp_server.py`
- services: [analytics](svc-analytics.md), [permissions](svc-permissions.md)

## Uses

[analytics](svc-analytics.md), [errors](svc-errors.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

Covered through the services that use it.

## See also

- Feature guide: [analytics](../features/analytics.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
