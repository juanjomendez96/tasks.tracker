---
title: "Design: TT-017"
summary: "Design of TT-017."
type: "spec"
status: "done"
tags: ["spec", "tt-017"]
aliases: ["TT-017"]
related: []
updated: 2026-11-03
---

# Design: TT-017

## Approach
Backend: `TaskRow` gains `priority`, `start_date` and `milestone_id` (one query, as today). `PERIODS` becomes
`(7, 30, 90, 180, 365)`. New pure functions in `services/analytics.py` build item lists from the context:
`on_time_items`, `late_items`, `done_by(kind)`, `lead_trend`, `due_soon_items(days)`, `overdue_bucket(b)`,
`no_due_items`, `planned_items`, `milestone_progress` (one extra query for the project's milestones). `KpisOut`
gains `completion`, `on_time`, `done_by`, `lead_trend`, `dates` (due soon, overdue buckets, no due date, planned vs
actual) and `milestones`. `_drill_items` gains the kinds `on_time`, `late`, `done_by` (with `group=board:<slug>` /
`tag:<name>` / `priority:<p>`), `lead_week` (with `week`), `due_soon` (with `days=7|14`), `overdue_age` (with
`bucket=1-7|8-30|31+`), `no_due`, `planned` and `milestone` (with `milestone=<id>`); `DrillRow` gains optional
`days` (days late, overdue days, actual − planned). Frontend: `AnalyticsPage` renders a tab list (Overview, Dates)
from `tab=` through `useSetSearchParam`; the period switch gets 180 and 365; Overview gets the new tiles and two
charts; a new `DatesTab.tsx` holds the Dates content. Drill-downs reuse `DrillDown.tsx`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Extend `KpisOut` (one request per page) | Same pattern and caching as today. | One endpoint per tab: more requests, duplicated context load. | |
| Tabs as buttons with `role="tab"`, state in the URL | Linkable, same as the other filters. | Separate routes per tab: the filters would need copying between routes. | |
| Current due date for on time (P2) | The history does not keep old values. | Reconstruct due dates from history: not possible today. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/analytics.py` | new item builders, periods | `kpis(...)`, `tasks_for(..., group, days, bucket, milestone)` | REQ-TT-017-02 to 12 |
| `api/analytics.py` | new query params on `/analytics/tasks` | `group`, `days`, `bucket`, `milestone` | REQ-TT-017-04 to 12 |
| `schemas.py` | `KpisOut` fields, `DrillRow.days` | | REQ-TT-017-03 to 11 |
| `features/analytics/AnalyticsPage.tsx`, `DatesTab.tsx`, `KpiTiles.tsx`, `Charts.tsx` | tabs, tiles, charts | `tab=` | REQ-TT-017-01, 13 |

## SOUP changes
N/A.
