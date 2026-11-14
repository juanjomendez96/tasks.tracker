---
title: "Tasks: TT-010"
summary: "The ordered build tasks of TT-010, each with its requirements and tests."
type: "spec"
status: "draft"
tags: ["spec", "tt-010"]
aliases: ["TT-010"]
related: []
updated: 2026-11-03
---

# Tasks: TT-010

_Build status: all rows built and verified on 2026-11-03 (see verification.md); gates G1 to G3 are still pending the maintainer. Ordered. Each task is one red-green-refactor cycle and one commit, and maps to one slice of the ticket (each slice its own PR, `feat(TT-010): ...`). Only what is listed here gets built. Nothing is built before gate G2+G3. Slice 1 does not need TT-007. Slices 2, 3, 4 and 7 wait for the project-admin check from TT-007, and slices 5 and 6 build on slice 3. Status is `todo` for all rows at drafting time._

| # | Task (ticket slice) | Requirements | Tests | Status |
|---|---|---|---|---|
| 0 | **Spike, design phase, before G3.** Prototype a 500-bar ECharts custom-series chart with a drag on a bar and on its ends. Throwaway branch, not merged. Result decides the drag approach (see design.md). | REQ-18, REQ-29, REQ-30 | none (spike; the drag test is TEST-19) | done (result in design.md, Spike result) |
| 1 | **Slice 1: data model and start date.** `Milestone` model, `Task.start_date`, `Task.milestone_id`, one migration (nullable, no backfill). `start_date` in create, update, REST, MCP `create_task` / `update_task`, the validation `start <= due`, history for start, Start property in the task dialog. | REQ-01, REQ-02, REQ-03, REQ-04 (start part), REQ-27 (start part), REQ-31 | TEST-01, TEST-02, TEST-03, TEST-04, TEST-28, TEST-32 | done |
| 2 | **Slice 2: milestones.** Milestone CRUD REST routes and MCP `create_milestone`; `milestone` on create and update (by id or unique name), project check, admin check (MCP fails closed until open question 1 is answered); delete keeps tasks; Milestone picker for admins and read-only text for others; history and events for milestones. | REQ-04 (milestone part), REQ-05, REQ-06, REQ-07, REQ-08, REQ-09, REQ-23 (milestone routes), REQ-27 (milestone part) | TEST-04, TEST-05, TEST-06, TEST-07, TEST-08, TEST-09, TEST-24, TEST-28 | done |
| 3 | **Slice 3: roadmap service and API.** `app/services/roadmap.py` (lanes, bars, subtasks, dependencies, conflicts, unscheduled, Later, milestones, flags, today, window), route `GET /api/projects/{id}/roadmap`, SSE event on date and milestone changes, the fixed query count. | REQ-10, REQ-11, REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-17, REQ-23 (roadmap route), REQ-25, REQ-26 (backend), REQ-32 | TEST-10, TEST-11, TEST-12, TEST-13, TEST-14, TEST-16, TEST-17, TEST-18, TEST-24, TEST-26, TEST-27, TEST-30 (API part), TEST-33 | done |
| 4 | **Slice 4: ECharts timeline.** Board lanes, bars, faded done, overdue segment, today line, zoom (month, week, quarter), milestone markers with done/total, milestone highlight on click, bar click opens the dialog, keyboard focus and Enter, URL state for zoom, board, tag and months, reduced motion, live refresh of an open page, the Roadmap tab shown only to admins, screenshots for the PR. | REQ-20, REQ-21, REQ-22, REQ-23 (tab), REQ-26 (page), REQ-28, REQ-29 (render), REQ-30, REQ-33 | TEST-21, TEST-22, TEST-23, TEST-24 (tab), TEST-27 (page part), TEST-29, TEST-30 (render part), TEST-31, TEST-34 | done |
| 5 | **Slice 5: dependency arrows and conflicts.** Arrows for `blocks` links between visible tasks, conflict highlight on arrow and blocked task. | REQ-14, REQ-15 | TEST-14, TEST-15, TEST-16, TEST-35 | done (drawn by the slice 4 series; browser tests added in their own commit) |
| 6 | **Slice 6: unscheduled, Later and drag.** Unscheduled list (priority order), Later list of ideas with "Make tasks", drag a bar (one `PATCH`, both dates, snap back on refusal), drag an end (one field), drop an unscheduled task (sets due date). | REQ-16, REQ-17, REQ-18, REQ-19 | TEST-17, TEST-18, TEST-19, TEST-20, TEST-36 | done |
| 7 | **Slice 7: `get_roadmap` MCP tool and docs.** `get_roadmap(project, board?, months?, tag?)` calling the same service, parity check, refusal for non-admins; update `CLAUDE.md`, `docs/data-model.md`, `docs/mcp-tools.md`, and `docs/architecture.md` if a layer changed. | REQ-23 (MCP), REQ-24 | TEST-24, TEST-25 | done (tool only; the docs are left to the documentation change) |

## Requirement to test map

Every requirement has at least one planned test. Tests are named in the test function name or docstring
(for example `"""TEST-TT-010-25 verifies REQ-TT-010-24."""`). Backend tests run against the real Postgres (`make test`).
Playwright tests live in `e2e/tests/` and are marked `(e2e)`.

| REQ | Planned tests | Layer |
|---|---|---|
| REQ-TT-010-01 | TEST-TT-010-01 | backend |
| REQ-TT-010-02 | TEST-TT-010-02 | backend |
| REQ-TT-010-03 | TEST-TT-010-03 | e2e |
| REQ-TT-010-04 | TEST-TT-010-04 | backend (MCP) |
| REQ-TT-010-05 | TEST-TT-010-05 | backend; e2e for the Milestones section (slice 4) |
| REQ-TT-010-06 | TEST-TT-010-06 | backend |
| REQ-TT-010-07 | TEST-TT-010-07 | backend |
| REQ-TT-010-08 | TEST-TT-010-08 | backend |
| REQ-TT-010-09 | TEST-TT-010-09 | e2e |
| REQ-TT-010-10 | TEST-TT-010-10 | backend |
| REQ-TT-010-11 | TEST-TT-010-11 | backend (screenshot in TEST-22) |
| REQ-TT-010-12 | TEST-TT-010-12 | backend |
| REQ-TT-010-13 | TEST-TT-010-13 | backend |
| REQ-TT-010-14 | TEST-TT-010-14, TEST-TT-010-15 | backend; e2e |
| REQ-TT-010-15 | TEST-TT-010-16, TEST-TT-010-35 | backend; e2e |
| REQ-TT-010-16 | TEST-TT-010-17, TEST-TT-010-36 | backend; e2e |
| REQ-TT-010-17 | TEST-TT-010-18, TEST-TT-010-36 | backend; e2e |
| REQ-TT-010-18 | TEST-TT-010-19 | e2e |
| REQ-TT-010-19 | TEST-TT-010-20 | e2e |
| REQ-TT-010-20 | TEST-TT-010-21 | e2e |
| REQ-TT-010-21 | TEST-TT-010-22 | e2e (screenshot) |
| REQ-TT-010-22 | TEST-TT-010-23 | e2e |
| REQ-TT-010-23 | TEST-TT-010-24 | backend (all routes and tools); e2e (no tab) |
| REQ-TT-010-24 | TEST-TT-010-25 | backend |
| REQ-TT-010-25 | TEST-TT-010-26 | backend |
| REQ-TT-010-26 | TEST-TT-010-27 | backend; e2e (two pages) |
| REQ-TT-010-27 | TEST-TT-010-28 | backend |
| REQ-TT-010-28 | TEST-TT-010-29 | e2e |
| REQ-TT-010-29 | TEST-TT-010-30 | backend (API); e2e (render) |
| REQ-TT-010-30 | TEST-TT-010-31 | e2e |
| REQ-TT-010-31 | TEST-TT-010-32 | migration test and `alembic check` |
| REQ-TT-010-32 | TEST-TT-010-33 | backend (frozen clock) |
| REQ-TT-010-33 | TEST-TT-010-34 | e2e |

## Test list

| Test | Verifies | Name in the test file |
|---|---|---|
| TEST-TT-010-01 | REQ-TT-010-01 | start date is stored, cleared with null |
| TEST-TT-010-02 | REQ-TT-010-02 | start after due is 422 on create, update and drag |
| TEST-TT-010-03 | REQ-TT-010-03 | Start property click-to-edit sends one PATCH (e2e) |
| TEST-TT-010-04 | REQ-TT-010-04 | MCP create_task and update_task accept start_date and milestone; errors raise ToolError |
| TEST-TT-010-05 | REQ-TT-010-05 | milestone create, edit, delete; name and date required (e2e for Milestones section) |
| TEST-TT-010-06 | REQ-TT-010-06 | milestone of another project is refused |
| TEST-TT-010-07 | REQ-TT-010-07 | deleting a milestone keeps its tasks |
| TEST-TT-010-08 | REQ-TT-010-08 | non-admin milestone change is 403; response shows milestone to readers |
| TEST-TT-010-09 | REQ-TT-010-09 | non-admin sees read-only milestone; admin gets picker (e2e) |
| TEST-TT-010-10 | REQ-TT-010-10 | milestone done/total and late flag |
| TEST-TT-010-11 | REQ-TT-010-11 | one bar per open dated task, in its board lane, start from start or creation date |
| TEST-TT-010-12 | REQ-TT-010-12 | done flag and overdue flag |
| TEST-TT-010-13 | REQ-TT-010-13 | subtask row sits under its parent in the same lane |
| TEST-TT-010-14 | REQ-TT-010-14 | blocks link between visible tasks is one dependency; hidden end gives none |
| TEST-TT-010-15 | REQ-TT-010-14 | arrows are drawn between visible tasks (e2e) |
| TEST-TT-010-16 | REQ-TT-010-15 | conflict rule boundaries; done tasks not flagged |
| TEST-TT-010-17 | REQ-TT-010-16 | unscheduled list includes start-only tasks, priority order |
| TEST-TT-010-18 | REQ-TT-010-17 | Later list: status filter and quick-win order |
| TEST-TT-010-19 | REQ-TT-010-18 | bar drag sends one PATCH with both dates; end drag sends one field; refused drag snaps back (e2e) |
| TEST-TT-010-20 | REQ-TT-010-19 | drop of unscheduled task sets due date only (e2e) |
| TEST-TT-010-21 | REQ-TT-010-20 | bar click opens dialog; milestone click highlights its tasks (e2e) |
| TEST-TT-010-22 | REQ-TT-010-21 | zoom switch, today line, milestone markers with counts (e2e, screenshot) |
| TEST-TT-010-23 | REQ-TT-010-22 | zoom and filters survive reload (e2e) |
| TEST-TT-010-24 | REQ-TT-010-23 | non-admin gets 403 on roadmap, milestone routes, get_roadmap and create_milestone; no Roadmap tab (e2e) |
| TEST-TT-010-25 | REQ-TT-010-24 | get_roadmap equals the REST result for the same filters |
| TEST-TT-010-26 | REQ-TT-010-25 | query count is the same for 10 and 500 tasks |
| TEST-TT-010-27 | REQ-TT-010-26 | date change publishes an SSE event; two open pages update (e2e) |
| TEST-TT-010-28 | REQ-TT-010-27 | history sentence for start and milestone changes; milestone entity in activity log |
| TEST-TT-010-29 | REQ-TT-010-28 | reduced motion turns ECharts animation off (e2e) |
| TEST-TT-010-30 | REQ-TT-010-29 | 500 tasks: API under 500 ms; page renders under 2 s (API in backend, render in e2e) |
| TEST-TT-010-31 | REQ-TT-010-30 | timeline is an ECharts canvas; `echarts` version matches the ADR (e2e) |
| TEST-TT-010-32 | REQ-TT-010-31 | migration keeps existing rows, columns nullable, `alembic check` clean |
| TEST-TT-010-33 | REQ-TT-010-32 | frozen clock at 23:30 UTC: today line, overdue and creation bar agree |
| TEST-TT-010-34 | REQ-TT-010-33 | Tab reaches bars; Enter opens the dialog; Start and Due editable by keyboard (e2e) |
| TEST-TT-010-35 | REQ-TT-010-15 | conflict is highlighted on arrow and blocked task (e2e) |
| TEST-TT-010-36 | REQ-TT-010-16, REQ-TT-010-17 | unscheduled and Later panels show the right items; Make tasks opens promotion (e2e) |

## Gates before the first task
- G1 (scope) and G2+G3 (requirements, risk and design, Class A) pending maintainer approval. The maintainer's instruction to complete the backlog overnight is recorded in `log.md` and is not a gate approval.
- Task 0 (spike) is part of phase 3, after G2 and before G3. G2 is still pending, so the spike runs only with the maintainer's explicit go-ahead; its code is discarded and nothing from it is merged.
- Open questions in `scope.md` (1 to 9) need answers before task 1 is written as tests.
