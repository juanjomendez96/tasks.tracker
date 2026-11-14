---
title: "services/principal.py"
summary: "The `Principal` dataclass every service takes as its second argument"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-principal", "principal service"]
related: ["[[features/users-and-roles]]"]
source: ["backend/app/services/principal.py"]
updated: 2026-11-14
---

# services/principal.py

[Source](../../backend/app/services/principal.py) · 17 lines

## Responsibility

The `Principal` dataclass every service takes as its second argument: the user, the application role and the channel (`ui`, `api` or `claude`). It is built once at the edge of the app, from a session cookie or a personal token.

## Key functions

| Name | What it does |
|---|---|
| `class Principal` | Who is acting on a request: resolved once at the edge, passed to every service. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

Used by other services only.

## Uses

No other service.

## Tests

- [`backend/tests/test_analytics.py`](../../backend/tests/test_analytics.py)
- [`backend/tests/test_audit.py`](../../backend/tests/test_audit.py)
- [`backend/tests/test_canvas_roles.py`](../../backend/tests/test_canvas_roles.py)
- [`backend/tests/test_parallel.py`](../../backend/tests/test_parallel.py)
- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)
- [`backend/tests/test_personal_project.py`](../../backend/tests/test_personal_project.py)
- [`backend/tests/test_roadmap.py`](../../backend/tests/test_roadmap.py)
- [`backend/tests/test_session_capture.py`](../../backend/tests/test_session_capture.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
