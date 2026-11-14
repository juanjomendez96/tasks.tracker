---
title: "Design: TT-019"
summary: "Design of TT-019."
type: "spec"
status: "done"
tags: ["spec", "tt-019"]
aliases: ["TT-019"]
related: []
updated: 2026-11-03
---

# Design: TT-019

## Approach
In `services/analytics.py`, `_load_links(db, ctx)` reads, in one query, the `linked` and `unlinked` activity
rows of the project's tasks, plus the current `blocks` links (for links with no history and to know which
still exist) and, in a second query, the `deleted` rows of tasks (without the task join, filtered by
`payload.project_id`). From these and `Ctx.moves` it builds, per blocked task, the blocker spans (link on →
off) and cuts them by each blocker's done spans (from its moves). The union of a task's spans gives its
blocked intervals (overlaps merged). Time spent blocked, the weekly counts and top blockers are computed
from those intervals. A `blockers(db, principal, project, ...)` service returns `schemas.BlockersOut` through
`GET /api/projects/{ref}/analytics/blockers`; drills `blocked_time`, `blocked_week`, `top_blockers` go
through `tasks_for` (`DrillRow.days` optional field, shared with TT-018).
Frontend: a **Blockers** tab (`BlockersTab.tsx`) on TT-017's tab bar: two tiles, a weekly line (existing
`LineChart`) and a top blockers table.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Intervals replayed from activity rows | Uses the existing history; no migration. | A `blocked_since` column kept up to date: changes how data is recorded. | |
| Union of blocker spans per task | A task blocked by two tasks at once is blocked once. | Sum per blocker: double counts. | |
| Separate `/analytics/blockers` endpoint | The Overview stays fast. | Extend `KpisOut`: every load pays for the replay. | |
| Treat an `unlinked` row as ending the pair's interval (C4) | The row does not carry the kind; this is the simplest consistent reading. | Record the kind on new rows: changes the data recorded (out of scope; an idea). | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/analytics.py` | link replay, intervals, blockers summary, 3 drill KPIs | `blockers(...) -> BlockersOut` | REQ-TT-019-01 to 06, 08 |
| `api/analytics.py` | route | `GET /api/projects/{ref}/analytics/blockers?period&board&tag&tz` | REQ-TT-019-01 to 07 |
| `schemas.py` | `BlockersOut`, `BlockedWeek`, `TopBlocker`; `DrillRow.days` | | REQ-TT-019-03 to 05 |
| `features/analytics/BlockersTab.tsx`, `useAnalytics.ts` | new tab and query | `useBlockers(filters)` | REQ-TT-019-03 to 05 |

## SOUP changes
N/A.
