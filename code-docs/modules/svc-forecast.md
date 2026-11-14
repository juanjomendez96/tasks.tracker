---
title: "services/forecast.py"
summary: "Forecasts of when open work is done (TT-021)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-forecast", "forecast service"]
related: ["[[features/analytics]]", "[[svc-analytics]]", "[[svc-errors]]", "[[svc-principal]]"]
source: ["backend/app/services/forecast.py"]
updated: 2026-11-14
---

# services/forecast.py

[Source](../../backend/app/services/forecast.py) · 264 lines

## Responsibility

Forecasts of when open work is done (TT-021): a Monte Carlo walk over daily throughput.

The history is the number of tasks first done on each of the 42 local days before today. Each run
walks forward from tomorrow, draws one history day at random per day and subtracts its count from
the tasks left. Percentile dates are the earliest dates reached by at least that share of runs.
Read only, like the rest of Analytics; the random source is a parameter so tests are exact.

## Key functions

| Name | What it does |
|---|---|
| `class Simulation` |  |
| `runs_for` | 10,000 runs, fewer when the work would take long, so runs x days stays within the budget. |
| `simulate` | Walk `runs` futures from tomorrow; see the module docstring. |
| `class Target` |  |
| `history` | Tasks first done on each of the 42 local days before today, and those first done entries. |
| `forecast` | Takes `project_ref`, `target`, `by`, `board`, `tag`, `tz`, `rng`. |
| `milestone_forecasts` | The 85 % date of every milestone against its target (REQ-TT-021-06); filters do not apply. |
| `drill` | The tasks behind `remaining` and `history_done` (REQ-TT-021-08). |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/analytics.py`
- MCP tools in `mcp_server.py`
- services: [analytics](svc-analytics.md)

## Uses

[analytics](svc-analytics.md), [errors](svc-errors.md), [principal](svc-principal.md)

## Tests

- [`backend/tests/test_forecast.py`](../../backend/tests/test_forecast.py)

## See also

- Feature guide: [analytics](../features/analytics.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
