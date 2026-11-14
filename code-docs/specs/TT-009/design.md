---
title: "Design: TT-009"
summary: "page [label=\"Frontend: features/analytics\\n(page, tiles, ECharts)\\nclass A\"]; api [label=\"Router: api/analytics.py\\nGET analytics, GET analytics/tasks\\nclass A\"]; mcp [label=\"MCP tool: getkpis\\n(mcpserver.py)\\nclass A\"]; svc."
type: "spec"
status: "draft"
tags: ["spec", "tt-009"]
aliases: ["TT-009"]
related: []
updated: 2026-11-03
---

# Design: TT-009

_Class A: this design covers each software item touched, with the interfaces. Status: drafted, awaiting G2+G3 (maintainer)._

## Approach
Compute every KPI in one backend service, `app/services/analytics.py`, with SQL over `activity_log`, `tasks`,
`columns`, `boards`, `ideas` and `task_links`. The REST endpoint and the MCP tool are thin wrappers over the same
service function, so the page and Claude always get the same numbers. The page only lays out and formats what the
API returns (REQ-TT-009-18). Charts are Apache ECharts, imported module by module. No table, column or migration
is added. Filters travel as query parameters, so the same URL gives the same numbers.

```dot
digraph analytics {
  rankdir=LR;
  node [shape=box, style=rounded, fontname="Helvetica", fontsize=11];
  edge [fontname="Helvetica", fontsize=9];

  page   [label="Frontend: features/analytics\n(page, tiles, ECharts)\nclass A"];
  api    [label="Router: api/analytics.py\nGET analytics, GET analytics/tasks\nclass A"];
  mcp    [label="MCP tool: get_kpis\n(mcp_server.py)\nclass A"];
  svc    [label="Service: services/analytics.py\nKPIs in SQL, access check\nclass A"];
  perm   [label="TT-007 helper\nis project admin of project X\nclass A"];
  db     [label="PostgreSQL (read only)\nactivity_log, tasks, columns,\nboards, ideas, task_links\nclass A"];

  page -> api  [label="HTTPS JSON, filters as params"];
  api  -> svc  [label="call with user, filters"];
  mcp  -> svc  [label="call with user, filters"];
  svc  -> perm [label="refuse unless project admin"];
  svc  -> db   [label="SELECT only"];
}
```

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| KPIs computed in SQL in `services/analytics.py` | One place for the rules; the tool gets the same numbers; the browser stays simple | Browser computes from raw rows: duplicates the rules, and sends too much data | – |
| The page groups weeks on the server, using the `tz` the browser sends | Keeps all week and day rules in one place, and keeps `get_kpis` in step with the page | Page groups raw timestamps: two code paths and larger responses (this changes the ticket's "the page groups them", see scope open point 2) | – |
| No rollup table or cache | 10,000 rows and a few queries are fast enough (RISK-02 test decides); no sync to maintain | Materialised daily rollup table: a new table and a refresh job for a problem not yet measured (YAGNI) | – |
| Drill-down is a separate endpoint keyed by KPI name and filters | Each number lists exactly the rows it counts, with one code path per KPI; the summary stays small | Id lists in every summary response: heavy, and the page would still need a second call for details | – |
| Blocked age counts from task creation | "Open for how long" is measured from when the task was opened | Age from the blocking link's `created_at`: hides how long the task itself has been open | – |
| Ideas funnel is a snapshot; period and board filters do not apply | Ideas have no board, and no status history exists to filter by period | Period filter on status changes: the app keeps no history of idea status | – |
| Access check in the service, using the TT-007 helper | Same rule for API, tool and page; no new role | Check only in the router or only in the page: either can be bypassed by a direct call | – |
| Charts: Apache ECharts, tree-shaken | One library covers the bar, line, pie and custom shapes needed (WIP limit marks, funnel), with a per-chart and global animation switch | Chart.js, Recharts or hand-drawn SVG: each needs more code for the WIP limit or funnel, or leaves animation control to each chart. Full comparison in the ADR | [ADR-0006](../../adr/0006-use-apache-echarts-for-charts.md) "Use Apache ECharts for charts" (Proposed; set to Accepted at G3) |
| No live refresh over SSE | Not asked for; numbers refresh on open and on filter change | Invalidate on `task.*` events: more traffic and re-query cost for a page that is read, not watched (YAGNI) | – |
| `get_kpis` takes `tag` and `tz` in addition to the ticket's `board` and `days` | The acceptance criterion says the tool returns the page's numbers for the same filters; without `tag` and `tz` that cannot hold | Tool with only `board` and `days`: the numbers would differ from the page whenever a tag or non-UTC zone is used | – |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| Backend service `app/services/analytics.py` | New. `kpis(db, user, project_id, filters)` returns the summary; `tasks_for(db, user, project_id, kpi, filters, week=None)` returns the drill-down rows. Both take an `AsyncSession`, check access first, and never write. | Python functions; raises the forbidden error TT-007 defines, and `Invalid` (422) for bad filter values. Read-only, so no `ActivityLog` row and no SSE event. | REQ-01 to 09, 12, 14, 16, 17 |
| Backend schemas `app/schemas.py` | New `AnalyticsFilters` (`period` in {7, 30, 90}, `board`, `tag`, `tz`) and response models. | Pydantic models for the API and the tool. | REQ-10, 14 |
| Backend router `app/api/analytics.py` | New. `GET /api/projects/{id}/analytics?period=&board=&tag=&tz=` and `GET /api/projects/{id}/analytics/tasks?kpi=&week=&period=&board=&tag=&tz=`. Thin: parse, call the service, return. | JSON. 403 from the service's forbidden error, 404 for unknown board or project, 422 for bad values. | REQ-10, 11, 12 |
| Backend MCP `app/mcp_server.py` | New `get_kpis(project, board=None, days=30, tag=None, tz="UTC")` with the `tool` decorator. Calls the same service function, maps `Invalid` and forbidden to `ToolError`. | MCP tool, read-only. | REQ-13 |
| Access helper (TT-007) | Used, not changed. | `is project admin of project X` for the user. | REQ-12, 13 |
| Frontend `features/analytics/` | New folder: `AnalyticsPage.tsx` (route), `useAnalytics.ts` (TanStack Query; key includes all filters), `FiltersBar.tsx` (period, board, tag in URL search params), `KpiTiles.tsx`, `charts/*.tsx` (one file per chart type), `echarts.ts` (the only module that imports from `echarts/*`), `DrillDown.tsx` (list that opens the existing task dialog). | React components. The page holds no KPI formula. | REQ-10, 11, 15, 18, 19 |
| Frontend project layout | Adds an **Analytics** tab next to Boards and Ideas, shown only when the project's role for the current user is admin (field from TT-007). | Route `/projects/:slug/analytics`. | REQ-12 |
| Frontend theme `theme.css` | No change. Existing motion tokens and the reduce block are used. | CSS tokens. | REQ-15 |
| Frontend `package.json` | Adds `echarts` at an exact version (chosen at G3, at least two weeks old). | SOUP entry. | REQ-19 |
| Database | No change. Read queries only. | – | REQ-16 |
| Docs | `README.md` (feature list), `docs/mcp-tools.md` (`get_kpis`), `docs/architecture.md` (new service and the read path), `docs/data-model.md` (no entity change: one line saying analytics reads existing tables). | Markdown. | – |

## Query plan (backend)
- One **done-entry** set built as a CTE: creation entries (from `tasks` where the creation column is done) and move
  entries (from `activity_log` with `action = 'moved'`, joined to `tasks` so deleted tasks drop out). Left joins to
  `columns` so a deleted column is kept as a row with no done flag (REQ-17c).
- Board and tag filters are applied on the **current** column's board and the task's `tags`.
- First done entry per task, first move out of the first column per task, and first-column ids per board are
  computed once and reused by lead, cycle and throughput.
- Median and 85th percentile via `percentile_cont` over the interval in seconds, divided by 86400.
- Weeks: `date_trunc('week', ts AT TIME ZONE tz)` (Postgres week starts Monday), then converted back to UTC for output.
- Expected total: about six statements per summary call. Measured in RISK-02's test.

## Architecture view
The diagram in the Approach section shows the layers. Access is checked in the service, so the router and the tool
stay thin.

## SOUP changes
- **Apache ECharts** (`echarts`), Apache-2.0 licence, added to `frontend/package.json` at an exact version chosen at
  G3 (the version is not set in this spec; it must be at least two weeks old on the day it is added). Only the core
  module, the line, bar and pie charts, the grid, tooltip and legend components, and the canvas renderer are imported
  (REQ-TT-009-19). The bundle size before and after is recorded in the ADR. Known anomalies and the audit result are
  recorded in the ADR at G3.
- No backend dependency is added.

## Migrations
None. `alembic check` is unaffected. If RISK-TT-009-02 proves an index is needed, that index is a separate design
change, logged, with its own migration written by hand after a `pg_dump`.
