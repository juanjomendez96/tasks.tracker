---
title: "services/common.py"
summary: "One helper, `apply_changes`"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-common", "common service"]
related: ["[[architecture]]"]
source: ["backend/app/services/common.py"]
updated: 2026-11-14
---

# services/common.py

[Source](../../backend/app/services/common.py) · 8 lines

## Responsibility

One helper, `apply_changes`: sets the fields of a patch on a model row and returns the names that really changed, so every `update_*` service records only what changed.

## Key functions

| Name | What it does |
|---|---|
| `apply_changes` | Copy validated fields onto an ORM row, storing enums as their plain string value. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

Used by other services only.

## Uses

No other service.

## Tests

Covered through the services that use it.

## See also

- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
