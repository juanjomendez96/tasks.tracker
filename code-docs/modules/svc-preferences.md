---
title: "services/preferences.py"
summary: "A person's own display preferences (TT-040)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-preferences", "preferences service"]
related: ["[[features/customisation]]", "[[svc-errors]]", "[[svc-principal]]"]
source: ["backend/app/services/preferences.py"]
updated: 2026-11-14
---

# services/preferences.py

[Source](../../backend/app/services/preferences.py) · 38 lines

## Responsibility

A person's own display preferences (TT-040): colour theme and light/dark mode.

Kept on the account so they follow the person across devices. Only the caller's own account is
read or changed. Not a security event and not project activity, so nothing is recorded.

## Key functions

| Name | What it does |
|---|---|
| `get_preferences` |  |
| `update_preferences` | Merge `changes` into the saved preferences; an unknown key or value is refused. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/me.py`
- services: [home](svc-home.md)

## Uses

[errors](svc-errors.md), [principal](svc-principal.md)

## Tests

- [`backend/tests/test_preferences.py`](../../backend/tests/test_preferences.py)

## See also

- Feature guide: [customisation](../features/customisation.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
