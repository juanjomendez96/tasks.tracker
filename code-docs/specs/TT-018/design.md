---
title: "Design: TT-018"
summary: "Design of TT-018."
type: "spec"
status: "done"
tags: ["spec", "tt-018"]
aliases: ["TT-018"]
related: []
updated: 2026-11-03
---

# Design: TT-018

## Approach
Backend: in `services/analytics.py`, a replay of each task's history from the moves already loaded in
`Ctx.moves` (plus creation in its first column) gives a list of visits `(task, column, entered, left|None)`.
Every new number is built from that list: time in column, waiting now, reviewed, sent back (consecutive
visits on the same board where the new column's position is lower), cumulative flow (count of visits
covering each day's end), and age buckets from `created_at`. A new `flow(db, principal, project, ...)`
service returns `schemas.FlowOut`; `GET /api/projects/{ref}/analytics/flow` exposes it with the existing
filters plus `review`. The new drill KPIs (`time_in_column`, `waiting_now`, `reviewed`, `sent_back`, `age`)
go through the existing `tasks_for` with `column` and a new `bucket` parameter, and `DrillRow` gains
optional `days`, `from_column` and `to_column`.
Frontend: TT-017's tab bar gets a **Flow** tab rendering `FlowTab.tsx` (review picker, tiles, four charts
through the `Chart` wrapper). `echarts.ts` registers `ScatterChart` and `MarkLineComponent`; the stacked area
is a `LineChart` with `areaStyle`. `tests/test_echarts_soup.py` gets the two names in its list.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| One visit list per task, built once per request | Every flow number agrees with the others and is cheap to compute. | One SQL query per number: more queries, numbers can drift apart. | |
| Total time per task per column (B1) | Answers "how long did this take in review" per task. | Per visit: double counts tasks that bounced. | |
| Today's column positions for "backward" | History stores column ids only. | Store positions in move payloads: changes how data is recorded (out of scope). | |
| Separate `/analytics/flow` endpoint | The Overview stays fast; the Flow tab loads on demand. | Add to `KpisOut`: every page load pays for the replay. | |
| ScatterChart + MarkLine modules | Needed for the scatter and its p50/p85 lines. | A custom series: more code for a standard chart. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/analytics.py` | visits replay, flow summary, new drill KPIs | `flow(...) -> FlowOut`, `DRILL_KPIS` += 5 | REQ-TT-018-01 to 09, 11 |
| `api/analytics.py` | route | `GET /api/projects/{ref}/analytics/flow?period&board&tag&tz&review` | REQ-TT-018-01 to 10 |
| `schemas.py` | `FlowOut`, `ColumnTime`, `FlowPoint`, `ScatterPoint`, `AgeBucket`; `DrillRow` optional fields | | REQ-TT-018-01 to 09 |
| `features/analytics/FlowTab.tsx`, `useAnalytics.ts` | new tab and query | `useFlow(filters, review)` | REQ-TT-018-01 to 09 |
| `features/analytics/echarts.ts`, `tests/test_echarts_soup.py` | two modules | | REQ-TT-018-08 |

## SOUP changes
N/A (more modules of the pinned ECharts).
