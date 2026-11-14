---
title: "Design: TT-010"
summary: "Migration, one revision (hand-written after autogenerate, rehearsed on a restored copy, pgdump first):"
type: "spec"
status: "draft"
tags: ["spec", "tt-010"]
aliases: ["TT-010"]
related: []
updated: 2026-11-03
---

# Design: TT-010

_Class A for every item, so the design is kept at the level of software items and interfaces. Gate G3 (merged with G2 for Class A) pending maintainer approval. Nothing here is built before approval._

## Approach
Add two nullable things to tasks (`start_date`, `milestone_id`) and one new table (`milestones`). One new service,
`backend/app/services/roadmap.py`, builds the whole roadmap from a fixed set of queries. The REST route and the
MCP tool both call it, so the page and Claude always agree (REQ-24). Milestone rules and the admin check live in
the service layer, next to the existing task rules. The page is one ECharts canvas chart with a custom series for
the bars, lane labels and milestone markers, plus two plain lists (unscheduled, Later). Date edits go through the
existing task `PATCH` path, so validation, history and SSE come for free. Nothing new is stored for the view; zoom,
board, tag and months live in the URL.

## Data model

Migration, one revision (hand-written after autogenerate, rehearsed on a restored copy, `pg_dump` first):

| Table / column | Change | Notes |
|---|---|---|
| `milestones` | new | `id` PK; `project_id` FK `projects.id` ON DELETE CASCADE, indexed; `name` String(120) NOT NULL; `target_date` Date NOT NULL; `description` Text NOT NULL default `''`; `created_at`, `updated_at` (TimestampMixin). |
| `tasks.milestone_id` | new | Integer, nullable, FK `milestones.id` ON DELETE SET NULL, indexed. No backfill. |
| `tasks.start_date` | new | Date, nullable. No backfill. |

Decisions: no `NOT NULL`, no default, no backfill (REQ-31). The check "milestone belongs to the task's project" is in the
service, not a database constraint, because it needs two rows (YAGNI; one test covers it, REQ-06).

`Milestone` model: `Project.milestones` relationship, `Task.milestone` relationship (viewonly for output).

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| A `milestones` table per project | Milestones need a date, a description and a count of tasks, which a tag or a custom field cannot hold. | Tag named "v0.1.0": no date, no progress, and tags are plain text by design. Custom field: values are per task, so no shared date. | |
| `milestone_id` on `tasks`, FK with SET NULL | Each task has at most one milestone (ticket rule); deleting a milestone keeps tasks (REQ-07). | Join table: allows many milestones per task, which the ticket rules out (YAGNI). | |
| `start_date` nullable with no backfill | Old tasks keep working; a missing start falls back to the creation date in the service, so no data is written. | Backfill start = creation: writes data in a migration the ticket forbids. `NOT NULL`: breaks every existing row. | |
| One service `roadmap.py` with a fixed query count | Page and MCP must match (REQ-24); fixed queries keep 500 tasks fast (REQ-25). | Annotate per task (`links.annotate` style): one query per task, slow with 500. Build in the browser: logic duplicated in MCP, and no parity. | |
| Admin check in the service, not the router | Layering rule in CLAUDE.md; one check for API, MCP and page. | Check in each router: easy to miss one route (RISK-01). | |
| A bar move is one `PATCH` with both dates | Sending two requests can pass through start > due, which the server rejects (RISK-04). | Two `PATCH` calls: intermediate invalid state. Client-side only check: not enforced for MCP or the API. | |
| Subtask rows are placed right after the parent in the same lane | Ticket says "sit under their parent" and lanes are by board (open question 4). | Subtasks in a separate lane: loses the parent link on screen. | |
| Timeline drawn with ECharts custom series, one canvas | Ticket decision; reuses the TT-009 dependency; one chart for bars, markers and arrows. | HTML/SVG grid per bar: many DOM nodes, slow at 500 bars. Second library: rejected by REQ-30. | TT-009 ADR, or new at G3 |
| Drag implemented with ECharts' own drag on the custom series, if the spike passes | Keeps one interaction model with the chart. | dnd-kit over the chart: two coordinate systems to keep in step. Chosen only if the spike fails (see task 0). | |
| "Today" and creation dates in UTC from the server | One clock, no browser-local drift (RISK-06). | Browser local date: differs from server near midnight. | |
| Default window of 6 months (today minus 1 month to plus 5 months) when `months` is omitted | A window must exist; this one shows the near plan. Proposal, not in the ticket. | No default: an unbounded range renders too many months. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| Backend models (`app/models.py`) | `Milestone` class; `Task.milestone_id`, `Task.start_date`; `Project.milestones` | SQLAlchemy models | REQ-01, REQ-05, REQ-31 |
| Migration (`backend/alembic/versions`) | new revision: table and two columns | Alembic `upgrade` / `downgrade` | REQ-31 |
| Schemas (`app/schemas.py`) | `TaskCreate` / `TaskUpdate`: `start_date`, `milestone_id` (or `milestone` name for MCP only); `TaskOut`: `start_date`, `milestone` (ref: id, name, target_date); `MilestoneIn`, `MilestoneOut`, `RoadmapOut` | Pydantic | REQ-01, REQ-08, REQ-24 |
| Task service (`app/services/tasks.py`) | Validate `start_date <= due_date` on create and update; validate milestone project and admin rule; record history for start, due and milestone | `create_task`, `update_task` (existing signatures, new fields) | REQ-01, REQ-02, REQ-06, REQ-08, REQ-27 |
| Milestone service (`app/services/milestones.py`) | create, update, delete, list; admin check; history; SSE | `create_milestone`, `update_milestone`, `delete_milestone`, `list_milestones` | REQ-05, REQ-07, REQ-23, REQ-27 |
| Roadmap service (`app/services/roadmap.py`) | Build open/done bars, lanes, subtask rows, dependencies, conflicts, unscheduled, Later, milestones, flags; admin check | `build_roadmap(db, project_id, actor, board=None, months=6, tag=None) -> RoadmapOut` | REQ-09 to REQ-17, REQ-23, REQ-25, REQ-32 |
| Roadmap API (`app/api/roadmap.py`, new router) | Thin: `GET /api/projects/{id}/roadmap?board=&months=&tag=` | JSON `RoadmapOut` | REQ-23, REQ-25 |
| Milestone API (`app/api/milestones.py`, new router) | Thin: `GET /api/projects/{id}/milestones`, `POST /api/projects/{id}/milestones`, `PATCH /api/milestones/{id}`, `DELETE /api/milestones/{id}` | JSON | REQ-05, REQ-23 |
| MCP server (`app/mcp_server.py`) | `get_roadmap(project, board?, months?, tag?)`, `create_milestone(project, name, date, description?)`; `milestone` and `start_date` on `create_task` and `update_task`; all raise `ToolError` | MCP tools | REQ-04, REQ-23, REQ-24 |
| Events / SSE (`app/services/events.py`) | Publish `task.updated` (already) and `milestone.changed`; frontend maps both to the roadmap query | SSE payload | REQ-26 |
| Activity summary (`app/services/tasks.py` `_summary`) | Read the new payloads (start, due, milestone, milestone entity) | `list_activity` | REQ-27 |
| Frontend: roadmap (`frontend/src/features/roadmap/`) | Page and tab; ECharts timeline (custom series); unscheduled and Later lists; URL state (`zoom`, `board`, `tag`, `months`); Milestones section (admin) | TanStack query `roadmap`; `PATCH` for dates | REQ-18 to REQ-22, REQ-26, REQ-28, REQ-29, REQ-30, REQ-33 |
| Frontend: task dialog (`TaskDialog.tsx`) | Start and Milestone properties in the Properties rail, click-to-edit (`Inline.tsx` `PickBadge`, a date editor like Due) | `PATCH` of one field | REQ-03, REQ-08, REQ-09 |
| Frontend: project tabs (`ProjectLayout`) | Roadmap tab shown only when the API says the user is admin (`me.is_project_admin` from TT-007) | — | REQ-23 |
| E2E (`e2e/`) | Playwright tests and screenshots | `seedProject()` helper; `evidence(page, ...)` | all UI tests |
| Docs | `CLAUDE.md`, `docs/data-model.md`, `docs/mcp-tools.md`, `docs/architecture.md` | — | Definition of done |

## Roadmap response shape (for REQ-10 to REQ-17)
- `lanes`: one per board, in board order: `{board: {slug, name}, rows: [...]}`.
- `rows` per lane: sorted by board column position, then task position. A subtask row follows its parent when both are in the lane (REQ-13).
- A bar: `{task: TaskRef, priority, start, end, row, done, overdue, conflict, parent_id, milestone_id}`, where `start = start_date or created_at (UTC date)`, `end = due_date`.
- `dependencies`: `{from_id, to_id, conflict}` for `blocks` links with both ends on the roadmap.
- `unscheduled`: open tasks with no due date, priority order then position.
- `later`: ideas with status `new` or `exploring`, quick-win order (`{id, project_id, title, impact, effort, status, tags}`).
- `unscheduled` items are `{task: TaskRef, priority, start_date}`.
- `milestones`: `{id, name, target_date, description, done, total, late}`.
- `today`: server UTC date. `window`: the start and end of the `months` window.

The effective start used in conflict checks is the same value as a bar's `start`.

## Spike (task 0, before G3 approval)
Question: can a bar on a canvas ECharts chart be dragged, with its start and end handled separately, fast enough
for 500 bars, without a second coordinate system?

- Scope: a throwaway branch with a 500-bar custom-series chart and a 1-bar drag prototype. Not merged, not a
  production file. Its code is discarded (SDD rule 1: no production code before the gate).
- Pass criteria: a drag keeps 60 frames per second on a laptop with 500 bars (measured in the browser performance
  panel); the bar snaps to whole days; both ends can be dragged; the event returns the new dates to the caller.
- Outcome: write the result in a short note (a row in `log.md` and one line in the ADR's Consequences). If it
  passes, drag uses ECharts' own handling. If it fails, drag uses a dnd-kit layer over the chart (the rejected
  alternative in the decisions table), and this design is updated and G3 is asked again.

## Spike result (task 0, run before the build)
Run on the dev server in headless Chromium: a custom series with 500 bars on a 12,000 px canvas and a second one-item
"ghost" series. The pointer is read from the chart's own mouse events (`mousedown` on a bar gives the series and data
index), the move listener sits on `window`, and each move re-sets only the ghost series. Result: median 2.8 ms and worst
5.6 ms per mouse move, whole-day snapping, start edge, end edge and whole bar handled apart, no second coordinate system.
**Pass, so the drag is implemented on the chart itself** (no dnd-kit layer, no drag handles). Dragging an unscheduled task
onto the timeline is the browser's own drag and drop (`draggable` list item, `drop` on the chart's box), because that drag
starts outside the canvas. The spike code was thrown away; the build re-measures with 500 real tasks (TEST-TT-010-30).

## How the page is built (decided during the build)
- One scroll box holds three layers on one scale of `px per day` (week 16, month 6, quarter 2.4): a sticky header (month labels,
  Today pill and milestone chips, in DOM so they can be tested and clicked), a sticky left rail of one button per task row (in
  DOM so Tab and Enter work, REQ-TT-010-33) and the ECharts canvas (grid, today line, bars, arrows, milestone lines, ghost).
- The canvas has a `value` x axis in whole days since 1970 and a `value` y axis in rows, both hidden and with no margins, so a
  day is `(day - first) * px` pixels and a row is 28 px. The bar start/end and the rows come from the API; the page computes
  nothing but pixels and the dragged dates.
- Tall charts (more than 150 rows) are drawn at one canvas pixel per CSS pixel so 500 rows do not need a canvas of
  24,000 px; the chart module (`features/analytics/echarts.ts`) registers `CustomChart` in addition to the TT-009 parts.
- The page, and ECharts with it, loads lazily the first time the Roadmap tab is opened.
- `services/milestones.project_for_admin` is the one admin check used by milestones and the roadmap: 404 for a project the
  person cannot see, 403 below project admin.

## Architecture view
```dot
digraph roadmap {
  rankdir=LR;
  node [shape=box, style=rounded];
  page  [label="Roadmap page\n(ECharts)\nclass A"];
  dlg   [label="Task dialog\nclass A"];
  api   [label="Roadmap / milestone API\n(thin routers)\nclass A"];
  mcp   [label="MCP tools\nclass A"];
  svc   [label="roadmap.py, milestones.py,\ntasks.py\nclass A"];
  db    [label="PostgreSQL\nmilestones, tasks.start_date,\ntasks.milestone_id\nclass A"];
  page -> api [label="GET roadmap, PATCH dates"];
  dlg  -> api [label="PATCH start / milestone"];
  mcp  -> svc [label="get_roadmap, create_milestone"];
  api  -> svc [label="same services"];
  svc  -> db  [label="fixed queries"];
}
```

## Access
- The admin check is one function in the service layer: "is the current user a project admin of project P" from TT-007. Every roadmap and milestone entry point calls it first and refuses on false (REQ-23).
- Task reads include the milestone for all users who can read the task; task writes of `milestone_id` require admin (REQ-08).
- MCP: until open question 1 is answered, MCP calls have no user identity and the admin check fails closed (RISK-12).

## Testing approach
- Backend tests run against the real Postgres (`make test`). Each TEST id is in the test name or docstring.
- Frontend behaviour through Playwright, with `seedProject()` and `expect.poll` for API reads after a drag.
- Screenshots via `evidence(page, ...)`: roadmap overview, zoom week, milestone flagged, conflict arrow, non-admin with no tab.

## SOUP changes
- **Apache ECharts** (`echarts`), exact version pinned in `frontend/package.json` and in the ADR. Purpose: the timeline and custom series. Requirements: REQ-30, REQ-28, REQ-29. Known anomalies to check at pin time: the npm advisory list. If TT-009 already added it, no new entry; this change only reuses it.
- No other new third-party software.

## Dependencies on other tickets
- TT-007: project admin role and the admin check. Slice 2 onward cannot merge until it exists.
- TT-009: ECharts dependency and ADR. If absent, this ticket's first slice writes the ADR and adds the dependency.
