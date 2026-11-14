---
title: "services/search.py"
summary: "The ⌘K search (TT-046, read only)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-search", "search service"]
related: ["[[features/search]]", "[[svc-errors]]", "[[svc-links]]", "[[svc-permissions]]", "[[svc-principal]]"]
source: ["backend/app/services/search.py"]
updated: 2026-11-14
---

# services/search.py

[Source](../../backend/app/services/search.py) · 163 lines

## Responsibility

The ⌘K search (TT-046, read only): tasks and ideas of the projects the person can see, by key,
title or words in their text. Access is `permissions.visible_clause`, as everywhere else.

## Key functions

| Name | What it does |
|---|---|
| `prefix_query` | `to_tsquery` text for typing: every word needed, the last one as a prefix. Only word characters get through, so nothing the person types is |
| `search` | Takes `q`, `project`, `limit`. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Asks `permissions` for: `visible_clause`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/search.py`

## Uses

[errors](svc-errors.md), [links](svc-links.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md), [tasks](svc-tasks.md)

## Tests

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)
- [`backend/tests/test_search.py`](../../backend/tests/test_search.py)

## See also

- Feature guide: [search](../features/search.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
