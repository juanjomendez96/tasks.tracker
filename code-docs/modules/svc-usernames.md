---
title: "services/usernames.py"
summary: "Username spelling, kept apart so `auth` and `users` need not import each other."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-usernames", "usernames service"]
related: ["[[features/users-and-roles]]"]
source: ["backend/app/services/usernames.py"]
updated: 2026-11-14
---

# services/usernames.py

[Source](../../backend/app/services/usernames.py) · 5 lines

## Responsibility

Username spelling, kept apart so `auth` and `users` need not import each other.

## Key functions

| Name | What it does |
|---|---|
| `normalize_username` | Takes `value`. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

Used by other services only.

## Uses

No other service.

## Tests

- [`backend/tests/test_service_imports.py`](../../backend/tests/test_service_imports.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
