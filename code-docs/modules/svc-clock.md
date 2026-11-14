---
title: "services/clock.py"
summary: "`now()`, so a test can freeze the time (`frozen_clock`) and everything that depends on the date is exact."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-clock", "clock service"]
related: ["[[architecture]]"]
source: ["backend/app/services/clock.py"]
updated: 2026-11-14
---

# services/clock.py

[Source](../../backend/app/services/clock.py) · 7 lines

## Responsibility

`now()`, so a test can freeze the time (`frozen_clock`) and everything that depends on the date is exact.

## Key functions

| Name | What it does |
|---|---|
| `now` |  |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- services: [analytics](svc-analytics.md), [auth](svc-auth.md), [home](svc-home.md), [my_work](svc-my_work.md), [notifications](svc-notifications.md), [reports](svc-reports.md), [roadmap](svc-roadmap.md), [scheduler](svc-scheduler.md), [session_links](svc-session_links.md), [sessions](svc-sessions.md), [tokens](svc-tokens.md), [users](svc-users.md)

## Uses

No other service.

## Tests

- [`backend/tests/test_reports.py`](../../backend/tests/test_reports.py)
- [`backend/tests/test_session_capture.py`](../../backend/tests/test_session_capture.py)

## See also

- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
