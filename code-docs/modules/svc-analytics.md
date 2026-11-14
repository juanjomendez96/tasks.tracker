---
title: "services/analytics.py"
summary: "KPIs of a project, read from tasks and the activity log (nothing is written)."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-analytics", "analytics service"]
related: ["[[features/analytics]]", "[[0006-use-apache-echarts-for-charts]]", "[[svc-boards]]", "[[svc-clock]]", "[[svc-errors]]", "[[svc-forecast]]"]
source: ["backend/app/services/analytics.py"]
updated: 2026-11-14
---

# services/analytics.py

[Source](../../backend/app/services/analytics.py) · 1612 lines

## Responsibility

KPIs of a project, read from tasks and the activity log (nothing is written).

Only project admins may ask. Every KPI is built from lists of `Item`s (a task and the moment that
puts it in the KPI), so the numbers and the drill-down lists can never disagree: a count is the
length of its list. Local days and weeks use the time zone the caller sends; weeks start Monday.

## Key functions

| Name | What it does |
|---|---|
| `class Filters` |  |
| `class ColumnRow` |  |
| `class TaskRow` |  |
| `class Move` |  |
| `class Item` | One row of a KPI: a task and what puts it there (when, and in which column). |
| `class Ctx` |  |
| `percentile` | Like Postgres percentile_cont: linear interpolation between the closest ranks. |
| `admin_or_404` | Analytics exists only for project admins: anyone else gets the outsider's 404 (TT-036). |
| `window` | The time zone, now, today there, and the start of the period's first local day. |
| `load` | Everything the KPIs need, without any access check: callers decide who may see it. |
| `done_entries` | Every moment a task entered a done column, oldest first per task (REQ-TT-009-17). |
| `throughput_items` | Takes `ctx`. |
| `created_items` | Takes `ctx`. |
| `first_done_entries` | The earliest done entry of each task that has one (it may fall outside the period). |
| `lead_items` | Tasks whose first done entry is in the period; `at` is that entry. |
| `cycle_items` | Of those, the ones that left the first column of their board no later than they finished. |
| `open_tasks` | Takes `ctx`. |
| `wip_columns` | Takes `ctx`. |
| `blocked_tasks` | Open tasks that an open task blocks, once each, oldest first. |
| `first_columns` | The first column (lowest position) of each board. |
| `in_progress_tasks` | Open tasks outside their board's first column (and outside done columns) (TT-020 P3). |
| `overdue_tasks` | Takes `ctx`. |
| `oldest_open_tasks` | Takes `ctx`. |
| `claude_share` | Takes `ctx`. |
| `claude_created_items` | The `created` rows (with their actor) of tasks created in the period. |
| `tasks_from_ideas` | Board and tag filters do not apply: the funnel counts every task an idea produced. |
| `ideas_funnel` | Takes `ctx`. |
| `completion` | Done entries in the period against tasks created in it (REQ-TT-017-03). |
| `done_by_items` | Takes `ctx`, `group`. |
| `done_by` | The period's done entries per board (current board), tag and priority (REQ-TT-017-05). |
| | and 44 more, see the source |

## Events and history

Publishes no SSE event of its own.

## Permissions

Asks `permissions` for: `authorize`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/analytics.py`
- MCP tools in `mcp_server.py`
- services: [export](svc-export.md), [forecast](svc-forecast.md), [home](svc-home.md), [people](svc-people.md), [reports](svc-reports.md)

## Uses

[boards](svc-boards.md), [clock](svc-clock.md), [errors](svc-errors.md), [forecast](svc-forecast.md), [people](svc-people.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_analytics.py`](../../backend/tests/test_analytics.py)
- [`backend/tests/test_analytics_blockers.py`](../../backend/tests/test_analytics_blockers.py)
- [`backend/tests/test_analytics_boards.py`](../../backend/tests/test_analytics_boards.py)
- [`backend/tests/test_analytics_dates.py`](../../backend/tests/test_analytics_dates.py)
- [`backend/tests/test_analytics_flow.py`](../../backend/tests/test_analytics_flow.py)
- [`backend/tests/test_analytics_people.py`](../../backend/tests/test_analytics_people.py)

## See also

- Feature guide: [analytics](../features/analytics.md)
- [ADR-0006](../adr/0006-use-apache-echarts-for-charts.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
