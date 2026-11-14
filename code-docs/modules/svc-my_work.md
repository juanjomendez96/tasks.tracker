---
title: "services/my_work.py"
summary: "My work (TT-041, read only)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-my_work", "my_work service"]
related: ["[[features/assignee-and-personal-projects]]", "[[0012-personal-projects-are-visible-only-to-their-owner]]", "[[svc-clock]]", "[[svc-column_rules]]", "[[svc-links]]", "[[svc-permissions]]"]
source: ["backend/app/services/my_work.py"]
updated: 2026-11-14
---

# services/my_work.py

[Source](../../backend/app/services/my_work.py) · 93 lines

## Responsibility

My work (TT-041, read only): every task assigned to me in a project I can see right now, and
the tasks of my personal project, assigned or not.

## Key functions

| Name | What it does |
|---|---|
| `list_my_tasks` | Takes `status`, `project`, `due`. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Asks `permissions` for: `role_for`, `visible_clause`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/me.py`
- MCP tools in `mcp_server.py`
- services: [home](svc-home.md)

## Uses

[clock](svc-clock.md), [column_rules](svc-column_rules.md), [links](svc-links.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_my_work.py`](../../backend/tests/test_my_work.py)

## See also

- Feature guide: [assignee-and-personal-projects](../features/assignee-and-personal-projects.md)
- [ADR-0012](../adr/0012-personal-projects-are-visible-only-to-their-owner.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
