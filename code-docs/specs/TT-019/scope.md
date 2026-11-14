---
title: "Scope: TT-019 Analytics (c): blocked"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-019, slice c of TT-016 (milestone v1.0.0). Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-019"]
aliases: ["TT-019"]
related: []
updated: 2026-11-03
---

# Scope: TT-019 Analytics (c): blocked

_Change type: feature (released as `fix:`, patch). Ticket: TT-019, slice c of TT-016 (milestone v1.0.0). Status: draft for gate G1._

## Goal
Show how much blocking costs: how long finished tasks spent blocked, how blocking evolves week by week, and
which open tasks hold up the most others, on a new **Blockers** tab of the project's Analytics page.

## Problem report
N/A (feature).

## Decisions
Decisions D1–D10 of TT-016 apply (calendar days, D5). Proposed for this slice:

| # | Question | Decision |
|---|---|---|
| C1 | When is a task blocked | Proposed: a task is blocked at a moment when a `blocks` link from another task to it exists **and** that blocker is open (not in a done column). This is the rule of today's Blocked tile, applied over time. To confirm at G1. |
| C2 | Blockers outside the filters | Proposed: a blocker on another board or without the filtered tag still blocks (as today); the board and tag filters apply to the **blocked** task. To confirm at G1. |
| C3 | Which tasks count for "time spent blocked" | Proposed: tasks whose first done entry falls in the period (the lead-time sample), with their total blocked days from creation to that entry. To confirm at G1. |
| C4 | A removed link whose kind is not recorded | `unlinked` history rows do not say which kind was removed. Proposed: an `unlinked` row between a blocked task and its blocker ends the blocked interval; if a `blocks` link between them still exists today, the interval continues from the last `linked` row. Stated as a known limitation. To confirm at G1. |

## Dependencies
| Ticket | Kind | Effect |
|---|---|---|
| TT-017 (slice a) | **Blocking for the UI** | Owns the tab infrastructure (Overview + Dates tabs, `tab=` param, shared filters, periods 180/365). This slice adds the **Blockers** tab on top of it. The backend can be built in parallel. |
| TT-018 (slice b) | Soft | Both add drill KPIs and `DrillRow` fields in `analytics.py` / `schemas.py`; whichever merges second rebases. |

## In scope
- **Time spent blocked**: per task of the sample (C3), total blocked days; tile = median, plus the share of the sample that was ever blocked; drill = tasks with their blocked days.
- **Blocked over time**: number of blocked open tasks at the end of each week of the period (line), from the same intervals; the last point equals today's Blocked tile.
- **Top blockers**: open tasks that currently block at least one open task, sorted by how many they block, then by the longest current blocked time they cause; each row shows the count and that longest time and opens the blocker.
- New drill KPIs: `blocked_time`, `blocked_week` (with `week=`), `top_blockers`.

## Out of scope
- Recording the link kind on `unlinked` rows (a change to how data is recorded; C4 notes the limitation; could be an idea).
- Forecasting impact of blockers (TT-021), exports (TT-022).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/analytics.py`, `api/analytics.py`, `schemas.py`) | A | Blocked intervals from link and move history; new summary and drill KPIs; read only. |
| Frontend (`features/analytics`) | A | Blockers tab: tiles, weekly line, top blockers table. |
| MCP server, Database | A | None. |

## Regulatory impact screen
Not a medical device. Class A.

| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Task data only. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes (low) | New read endpoint; project admins only, checked in the service. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Read only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | Uses the already registered LineChart. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New Blockers tab; README Analytics section updated. |

## Safety impact
None. The risks are blocked times that are wrong because of incomplete link history, and numbers that do not match their lists.
