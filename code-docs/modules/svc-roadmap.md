---
title: "services/roadmap.py"
summary: "The roadmap of a project"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-roadmap", "roadmap service"]
related: ["[[features/roadmap]]", "[[svc-boards]]", "[[svc-clock]]", "[[svc-errors]]", "[[svc-milestones]]"]
source: ["backend/app/services/roadmap.py"]
updated: 2026-11-14
---

# services/roadmap.py

[Source](../../backend/app/services/roadmap.py) · 268 lines

## Responsibility

The roadmap of a project: dated tasks by board lane, what blocks what, milestones, work with no
date yet and the ideas waiting behind it. Read only, for project admins.

One function builds it for the REST route and the MCP tool, with a fixed number of queries: the
project's boards, columns, tasks, blocking links, ideas and milestones are loaded once and sorted
in Python, so 10 tasks and 500 tasks cost the same number of round trips.

## Key functions

| Name | What it does |
|---|---|
| `class Row` | A task as the roadmap needs it. |
| `window_for` | The range of the data (TT-073): from the earliest to the latest of today, every bar and every milestone, so every task on the roadmap can be |
| `build_roadmap` | Takes `project_ref`, `board`, `tag`, `milestone`. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/roadmap.py`
- MCP tools in `mcp_server.py`

## Uses

[boards](svc-boards.md), [clock](svc-clock.md), [errors](svc-errors.md), [milestones](svc-milestones.md), [principal](svc-principal.md)

## Tests

- [`backend/tests/test_roadmap.py`](../../backend/tests/test_roadmap.py)
- [`backend/tests/test_roadmap_order.py`](../../backend/tests/test_roadmap_order.py)

## See also

- Feature guide: [roadmap](../features/roadmap.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
