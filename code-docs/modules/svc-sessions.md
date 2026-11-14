---
title: "services/sessions.py"
summary: "The sessions service."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-sessions", "sessions service"]
related: ["[[features/claude-sessions]]", "[[0009-capture-claude-code-sessions-with-hooks]]", "[[svc-clock]]", "[[svc-common]]", "[[svc-errors]]", "[[svc-events]]"]
source: ["backend/app/services/sessions.py"]
updated: 2026-11-14
---

# services/sessions.py

[Source](../../backend/app/services/sessions.py) · 264 lines

## Responsibility

Part of the services layer: see the functions below.

## Key functions

| Name | What it does |
|---|---|
| `status_of` | Takes `row`, `now`. |
| `annotate` | Set the transient `status` that SessionOut reads. |
| `get_session_row` | Resolve by internal id or external (Claude) session id. |
| `list_sessions` | `owner_only`: the caller's own sessions only, even for an application admin (Home, TT-065). |
| `start_session` | Idempotent on external_session_id: a resumed session reuses its row and is open again. |
| `add_note` | Takes `ref`, `data`. |
| `end_session` | Takes `ref`, `data`. |
| `touch` | The hook's Stop event: the session is still in use. Never moves backwards. |
| `link_task` | Takes `ref`, `data`. |
| `detail` | Takes `ref`. |
| `sessions_for_task` | The sessions that touched a task, newest first: what its dialog lists. |

## Events and history

Publishes `session.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`, `require_not_auditor`, `visible_clause`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/sessions.py`, `api/tasks.py`
- MCP tools in `mcp_server.py`
- services: [home](svc-home.md)

## Uses

[clock](svc-clock.md), [common](svc-common.md), [errors](svc-errors.md), [events](svc-events.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md), [tasks](svc-tasks.md)

## Tests

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [claude-sessions](../features/claude-sessions.md)
- [ADR-0009](../adr/0009-capture-claude-code-sessions-with-hooks.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
