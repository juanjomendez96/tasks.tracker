---
title: "Scope: TT-018 Analytics (b): review and stages + timelines"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-018, slice b of TT-016 (milestone v1.0.0). Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-018"]
aliases: ["TT-018"]
related: []
updated: 2026-11-03
---

# Scope: TT-018 Analytics (b): review and stages + timelines

_Change type: feature (released as `fix:`, patch). Ticket: TT-018, slice b of TT-016 (milestone v1.0.0). Status: draft for gate G1._

## Goal
Show where work waits and how it moves over time: the time tasks spend in each column (including review),
how often work is sent back, and the flow of tasks through the columns, on a new **Flow** tab of the
project's Analytics page.

## Problem report
N/A (feature).

## Decisions
Decisions D1–D10 of TT-016 apply. The ones that shape this slice:

| # | Question | Decision |
|---|---|---|
| D2 (TT-016) | How the review column is known | **Maintainer, 2026-11-03:** picked on the page (`review=<column id>` in the URL); default the column named "Review" (case-insensitive, trimmed) on the selected board, or on the first board that has one. No migration. |
| D5 (TT-016) | Days | **Maintainer, 2026-11-03:** calendar days. |
| B1 | Time in column: per visit or total per task | Proposed: **total per task** — the sum of all its visits to that column. A task that went Review → In Progress → Review counts once, with both visits added. To confirm at G1. |
| B2 | Which tasks count for time in column | Proposed: tasks whose first done entry falls in the period (the lead-time sample), so the numbers describe finished work. Open tasks still in a column are shown separately as "waiting now" with their time so far. To confirm at G1. |
| B3 | Cumulative flow resolution | Proposed: one point per day for periods up to 90 days, one per week for 180 and 365 days. To confirm at G1. |

## Dependencies
| Ticket | Kind | Effect |
|---|---|---|
| TT-017 (slice a) | **Blocking for the UI** | Owns the tab infrastructure (Overview + Dates tabs, `tab=` param, shared filters, periods 180/365). This slice adds the **Flow** tab on top of it. The backend can be built in parallel; the UI is merged after TT-017. |
| TT-016 slices c–h | None | Separate tabs and services; no shared files beyond `analytics.py`, `schemas.py` and the tab list. |

## In scope
- **Time in column**: for each column of the board(s) in view, the median and 85th percentile of days spent there by finished tasks (B1, B2), plus "waiting now" (open tasks currently in it, with days so far). Horizontal bar per column; a bar opens its tasks with their days.
- **Reviewed**: tasks of the sample that spent time in the review column; tile = count, with median review days. The review column is chosen with a picker on the Flow tab (D2).
- **Sent back (rework)**: backward moves in the period (a move to a column with a lower position on the same board); tile = count of tasks sent back at least once; rework rate = tasks sent back ÷ tasks done in the period. Drill = each backward move (from → to, when).
- **Cumulative flow**: tasks in each column per day (or week, B3) over the period, stacked area, done column(s) at the bottom.
- **Cycle time scatter**: one dot per task of the cycle-time sample (x = done date, y = cycle days), with p50 and p85 lines; a dot opens the task.
- **Age of open work**: open tasks in buckets 0–7, 8–30, 31–90, 90+ days since creation; a bucket opens its tasks.
- New drill-down KPI names for each list, with the existing filters (period, board, tag).

## Out of scope
- A column setting "is a review stage" (D2: no migration).
- Working-day calculations (D5), forecasting (TT-021), exports (TT-022).
- Any change to how moves are recorded.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/analytics.py`, `api/analytics.py`, `schemas.py`) | A | New flow summary and drill-down KPIs; read only. |
| Frontend (`features/analytics`) | A | Flow tab, review column picker, four charts. |
| Frontend chart module (`features/analytics/echarts.ts`) | A | Registers `ScatterChart` and `MarkLineComponent` (tree-shaken modules of the pinned ECharts; no new package). |
| MCP server, Database | A | None. |

## Regulatory impact screen
Not a medical device. Class A.

| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Task data only; no per-person numbers (that is TT-024). |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes (low) | New read endpoints; project admins only, checked in the service like the existing analytics. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Read only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | More modules of the already pinned ECharts. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New Flow tab; README Analytics section updated. |

## Safety impact
None. The risks are numbers that do not match their task lists, a slow page on large histories, and moves into deleted columns.
