---
title: "Tasks: TT-009"
summary: "The ordered build tasks of TT-009, each with its requirements and tests."
type: "spec"
status: "draft"
tags: ["spec", "tt-009"]
aliases: ["TT-009"]
related: []
updated: 2026-11-03
---

# Tasks: TT-009

_Ordered. Each task is small enough for one red-green-refactor cycle and one commit. Only what is listed here gets built.
Nothing starts before G2+G3 is approved, and nothing starts before TT-007 is merged (its project-admin role is needed)._

Each task is one PR-sized slice where possible, matching the slices suggested in the ticket. Test ids are planned; each
test's name or docstring carries its ids so `trace_check.py` can link it.

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | ADR "Use Apache ECharts for charts" written as Proposed; add `echarts` at the chosen exact version to `frontend/package.json` with the core, line, bar, pie, grid, tooltip, legend and canvas-renderer modules only | REQ-TT-009-19 | TEST-TT-009-19 | done (echarts 6.1.0 pinned; the ADR is written in the documentation change) |
| 2 | Service: throughput, created vs completed, and the data rules (deleted tasks, reopen, deleted column, moves across boards) | REQ-TT-009-01, 07, 17 | TEST-TT-009-01, 07, 17 | done |
| 3 | Service: lead time and cycle time (median and 85th percentile, counts) | REQ-TT-009-02, 03 | TEST-TT-009-02, 03 | done |
| 4 | Service: WIP, blocked, overdue and oldest open tasks, Claude's share, ideas funnel | REQ-TT-009-04, 05, 06, 08, 09 | TEST-TT-009-04, 05, 06, 08, 09 | done |
| 5 | Schemas and API summary endpoint: filters (period, board, tag, tz), access check through the TT-007 helper, time zone handling and Monday weeks | REQ-TT-009-10, 12, 14 | TEST-TT-009-10, 12, 14 | done |
| 6 | Drill-down endpoint `GET /api/projects/{id}/analytics/tasks` with `kpi` and `week` | REQ-TT-009-11 | TEST-TT-009-11 | done |
| 7 | MCP tool `get_kpis` (same service, `ToolError` on refusal and bad values) | REQ-TT-009-13 | TEST-TT-009-13 | done |
| 8 | Performance test on 1,000 tasks and 10,000 activity rows; add an index only if the test fails (separate logged change) | REQ-TT-009-16 | TEST-TT-009-16 | done (0.2 s on the seeded data, no index needed) |
| 9 | Frontend page: Analytics tab shown only to project admins, filters in the URL, KPI tiles, values from the API only | REQ-TT-009-10, 12, 18 | TEST-TT-009-10, 12, 18 (Playwright) | done |
| 10 | Frontend charts with ECharts (throughput, created vs completed, WIP with limit marks, Claude's share, ideas funnel); animation off under reduced motion | REQ-TT-009-15 | TEST-TT-009-15 (Playwright) | done |
| 11 | Drill-down list in the UI, each row opens the task dialog | REQ-TT-009-11 | TEST-TT-009-11 (Playwright) | done |
| 12 | Docs: README, `docs/mcp-tools.md`, `docs/architecture.md`, `docs/data-model.md` (one line), ADR set to Accepted at G3 close; evidence screenshots with `evidence(page, "analytics-…")` for the PR | – (docs and evidence for all) | – | partly done (evidence screenshots done; README, docs and the ADR are left to the documentation change) |
| 13 | Verify: full suite, `ruff`, `npm run typecheck`, `alembic check` (no change expected), trace check, `verification.md` rows with commit and date | all | all | done |

## Requirement to test map

| Requirement | Test | Layer |
|---|---|---|
| REQ-TT-009-01 Throughput | TEST-TT-009-01 | backend (pytest, real Postgres) |
| REQ-TT-009-02 Lead time | TEST-TT-009-02 | backend |
| REQ-TT-009-03 Cycle time | TEST-TT-009-03 | backend |
| REQ-TT-009-04 Work in progress | TEST-TT-009-04 | backend |
| REQ-TT-009-05 Blocked | TEST-TT-009-05 | backend |
| REQ-TT-009-06 Overdue and oldest open | TEST-TT-009-06 | backend |
| REQ-TT-009-07 Created vs completed | TEST-TT-009-07 | backend |
| REQ-TT-009-08 Claude's share | TEST-TT-009-08 | backend |
| REQ-TT-009-09 Ideas funnel | TEST-TT-009-09 | backend |
| REQ-TT-009-10 Filters | TEST-TT-009-10 | backend (422, 404) and Playwright (URL, numbers after change) |
| REQ-TT-009-11 Drill-down | TEST-TT-009-11 | backend (list length = count) and Playwright (row opens dialog) |
| REQ-TT-009-12 Access | TEST-TT-009-12 | backend (each role, application admin, anonymous) and Playwright (tab hidden) |
| REQ-TT-009-13 get_kpis | TEST-TT-009-13 | backend (same numbers as API, refusal, bad values) |
| REQ-TT-009-14 Time zone and weeks | TEST-TT-009-14 | backend (America/New_York Sunday case, UTC default) |
| REQ-TT-009-15 Reduced motion | TEST-TT-009-15 | Playwright with reduced-motion emulation |
| REQ-TT-009-16 Performance | TEST-TT-009-16 | backend timing and Playwright timing |
| REQ-TT-009-17 Data rules | TEST-TT-009-17 | backend (one case per rule) |
| REQ-TT-009-18 One source of numbers | TEST-TT-009-18 | Playwright (tiles equal API) and review record |
| REQ-TT-009-19 SOUP | TEST-TT-009-19 | review check of `package.json` and the chart module imports, recorded in `verification.md` |

## Test data
All fixtures are synthetic. Seeded projects are created by `seedProject()` in `e2e/helpers.ts` for browser tests and
deleted afterwards. Backend tests seed tasks and activity rows with fixed timestamps. No real project data is used.
