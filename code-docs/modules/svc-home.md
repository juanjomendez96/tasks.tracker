---
title: "services/home.py"
summary: "Home (TT-064)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-home", "home service"]
related: ["[[features/home]]", "[[svc-principal]]"]
source: ["backend/app/services/home.py"]
updated: 2026-11-14
---

# services/home.py

[Source](../../backend/app/services/home.py) · 377 lines

## Responsibility

Home (TT-064): all of my work at a glance, read only.

It reuses what exists: My work's open tasks for the highlights, Analytics' lists for an admin's
numbers and for my own numbers (TT-065), the task history's sentences for recent changes, the
notifications list for mentions, and the ideas and sessions lists for Ideas and Claude.
The one write is `record_visit`, the time a person last opened a board of a project in the app,
kept as `last_seen` in their preferences (D6, D7).

## Key functions

| Name | What it does |
|---|---|
| `record_visit` | Note that the person opened a board of the project now; the caller commits. Only a person in the app visits: Claude or a token reading a boa |
| `home` | Takes `tz`. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Asks `permissions` for: `visible_clause`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/me.py`
- MCP tools in `mcp_server.py`
- services: [boards](svc-boards.md)

## Uses

[principal](svc-principal.md)

## Tests

- [`backend/tests/test_home.py`](../../backend/tests/test_home.py)
- [`backend/tests/test_home_blocks.py`](../../backend/tests/test_home_blocks.py)

## See also

- Feature guide: [home](../features/home.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
