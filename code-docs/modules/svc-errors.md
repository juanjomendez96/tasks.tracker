---
title: "services/errors.py"
summary: "The exceptions services raise"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-errors", "errors service"]
related: ["[[architecture]]"]
source: ["backend/app/services/errors.py"]
updated: 2026-11-14
---

# services/errors.py

[Source](../../backend/app/services/errors.py) · 18 lines

## Responsibility

The exceptions services raise: `NotFound` (404, also used when a caller may not know a thing exists), `Invalid` (422 with one message), `TooLarge` (413), `Forbidden` (403) and `Unauthenticated` (401). Routers map them to HTTP; MCP tools turn them into `ToolError`.

## Key functions

| Name | What it does |
|---|---|
| `class NotFound` |  |
| `class Invalid` |  |
| `class TooLarge` | The request body is over a limit (413). |
| `class Forbidden` | The caller is known but their role does not allow this. |
| `class Unauthenticated` | No valid credentials. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

Used by other services only.

## Uses

No other service.

## Tests

- [`backend/tests/test_accounts.py`](../../backend/tests/test_accounts.py)
- [`backend/tests/test_users.py`](../../backend/tests/test_users.py)

## See also

- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
