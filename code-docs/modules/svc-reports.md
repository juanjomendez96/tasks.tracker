---
title: "services/reports.py"
summary: "Scheduled analytics reports (TT-023, ADR-0008)."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-reports", "reports service"]
related: ["[[features/analytics]]", "[[0008-run-scheduled-reports-inside-the-api]]", "[[svc-analytics]]", "[[svc-audit]]", "[[svc-boards]]", "[[svc-clock]]"]
source: ["backend/app/services/reports.py"]
updated: 2026-11-14
---

# services/reports.py

[Source](../../backend/app/services/reports.py) · 511 lines

## Responsibility

Scheduled analytics reports (TT-023, ADR-0008).

A project admin schedules a report of one Analytics tab (weekly or monthly, at an hour in a time
zone). The runner (`services/scheduler.py`) makes each run as the schedule's creator, so the same
access rules apply as on the page: a run keeps the tab's numbers as a JSON snapshot and the tab's
lists as CSV files (TT-022's builder), and the Reports tab lists them. Everything is decided here;
the routes and the runner only call these functions.

## Key functions

| Name | What it does |
|---|---|
| `next_due` | The first due moment strictly after `after`, as UTC. The hour is read in the schedule's time zone on each day, so a run stays at 09:00 local |
| `webhook_url` | Takes `row`. |
| `check_webhook` | Refuse anything but https to a public address (REQ-TT-023-11). Called when a URL is saved and again before each call, since a name can start |
| `list_schedules` | Takes `ref`. |
| `create_schedule` | Takes `ref`, `data`. |
| `update_schedule` | Takes `ref`, `schedule_id`, `data`. |
| `delete_schedule` | Takes `ref`, `schedule_id`. |
| `make_run` | Make one run of a schedule for `due_at`. None when another runner already made it. |
| `run_now` | A run made at once by a project admin, to try a schedule (it counts like any other run). |
| `list_runs` | Takes `ref`, `schedule_id`. |
| `get_run` | Takes `ref`, `run_id`. |
| `run_file` | Takes `ref`, `run_id`, `name`. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Asks `permissions` for: `project_role`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/reports.py`
- MCP tools in `mcp_server.py`
- services: [scheduler](svc-scheduler.md)

## Uses

[analytics](svc-analytics.md), [audit](svc-audit.md), [boards](svc-boards.md), [clock](svc-clock.md), [crypto](svc-crypto.md), [errors](svc-errors.md), [export](svc-export.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_reports.py`](../../backend/tests/test_reports.py)

## See also

- Feature guide: [analytics](../features/analytics.md)
- [ADR-0008](../adr/0008-run-scheduled-reports-inside-the-api.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
