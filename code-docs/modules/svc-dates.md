---
title: "services/dates.py"
summary: "Plan dates (a task's start and due date, a milestone's target) stay between 1900 and 2199 (TT-073)."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-dates", "dates service"]
related: ["[[features/roadmap]]", "[[svc-errors]]"]
source: ["backend/app/services/dates.py"]
updated: 2026-11-14
---

# services/dates.py

[Source](../../backend/app/services/dates.py) · 17 lines

## Responsibility

Plan dates (a task's start and due date, a milestone's target) stay between 1900 and 2199 (TT-073).

A mistyped year (9999, or 0026 for 2026) would otherwise stretch the roadmap over centuries. Only the
dates being set are checked, so a task stored before the rule can still be edited and fixed.

## Key functions

| Name | What it does |
|---|---|
| `check` |  |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- services: [forecast](svc-forecast.md), [milestones](svc-milestones.md), [tasks](svc-tasks.md)

## Uses

[errors](svc-errors.md)

## Tests

Covered through the services that use it.

## See also

- Feature guide: [roadmap](../features/roadmap.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
