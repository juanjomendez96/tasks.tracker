---
title: "services/scheduler.py"
summary: "The report runner (TT-023, ADR-0008)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-scheduler", "scheduler service"]
related: ["[[features/analytics]]", "[[0008-run-scheduled-reports-inside-the-api]]", "[[svc-clock]]", "[[svc-images]]", "[[svc-notifications]]", "[[svc-reports]]"]
source: ["backend/app/services/scheduler.py"]
updated: 2026-11-14
---

# services/scheduler.py

[Source](../../backend/app/services/scheduler.py) · 94 lines

## Responsibility

The report runner (TT-023, ADR-0008): a loop inside the api process.

Every minute `tick()` claims the schedules whose next due time has passed, one at a time, with
`FOR UPDATE SKIP LOCKED`: the claim moves `next_due_at` on and commits, so several api processes
never make the same run (and `report_runs` is unique per schedule and due time as a backstop).
After downtime only the latest missed due time is made, marked late. The time comes from
`clock.now()`, so tests drive it with a frozen clock.

## Key functions

| Name | What it does |
|---|---|
| `tick` | Make every run that is due now; returns how many this call made. Each tick also deletes notifications older than 90 days (TT-059) and images |
| `run_forever` | Tick every minute until cancelled (the api's lifespan cancels it on shutdown). |
| `start` | Start the loop in this process, unless TRACKER_SCHEDULER is "off". |
| `stop` | Cancel the loop and wait briefly, so a reload or shutdown is never held up by it. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

Used by other services only.

## Uses

[clock](svc-clock.md), [images](svc-images.md), [notifications](svc-notifications.md), [reports](svc-reports.md)

## Tests

- [`backend/tests/test_images.py`](../../backend/tests/test_images.py)
- [`backend/tests/test_notifications.py`](../../backend/tests/test_notifications.py)
- [`backend/tests/test_personal_project.py`](../../backend/tests/test_personal_project.py)
- [`backend/tests/test_reports.py`](../../backend/tests/test_reports.py)

## See also

- Feature guide: [analytics](../features/analytics.md)
- [ADR-0008](../adr/0008-run-scheduled-reports-inside-the-api.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
