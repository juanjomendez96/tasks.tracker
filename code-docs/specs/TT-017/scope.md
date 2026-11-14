---
title: "Scope: TT-017 Analytics (a): completed work, dates and milestones"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-017, slice a of TT-016. Milestone v1.0.0. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-017"]
aliases: ["TT-017"]
related: []
updated: 2026-11-03
---

# Scope: TT-017 Analytics (a): completed work, dates and milestones

_Change type: feature (released as `fix:`, patch). Ticket: TT-017, slice a of TT-016. Milestone v1.0.0. Status: draft for gate G1._

## Goal
Show project admins how work gets finished (rate, on time, by board/tag/priority, lead time trend) and how the
project stands against its dates and milestones, and give the Analytics page the tabs the other slices build on.

## Problem report
N/A (feature).

## Decisions already taken (TT-016, maintainer, 2026-11-03)
- D1 one PR per slice; D4 add periods 180 and 365; D5 calendar days; everything in v1.0.0.

## Decisions proposed by this spec (to confirm at G1)
| # | Question | Proposal |
|---|---|---|
| P1 | "Done by board / tag / priority" counts done **entries** (like the Throughput tile) or distinct tasks? | Entries, so the board split adds up to Throughput. A task with several tags counts once per tag; tasks without a tag go to "No tag". |
| P2 | On time is measured against which due date? | The task's **current** due date (the history keeps only that a due date changed, not its old value). |
| P3 | Do the board and tag filters apply to milestones? | Yes, like every other number; the period does not (a milestone counts all its tasks). |

## In scope
- **Tab infrastructure (owned by this slice):** tabs on the Analytics page, `tab=` in the URL (default `overview`),
  shared filters (period, board, tag) across tabs. Tabs: **Overview** (today's content) and **Dates**. Later
  slices add Flow (TT-018), Blockers (TT-019) and the others on top of this.
- Periods 180 and 365 days in the API and the period switch (D4).
- Overview additions: completion rate, done by board / tag / priority (switch), lead time trend (weekly p50/p85).
- Dates tab: on time vs late, due soon (7 and 14 days), overdue by age, open tasks without a due date, planned vs
  actual, milestone progress with "at risk".
- Every new number opens the list of tasks behind it (same drill-down as today).

## Out of scope
- Everything of slices b–h (flow, blockers, board comparison, forecasts, export, reports, people).
- Editing dates or milestones from Analytics; working days (D5); history of due date values (P2).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/analytics.py`, `api/analytics.py`, `schemas.py`) | A | New KPIs and drill kinds, periods 180/365. No migration. |
| Frontend (`features/analytics`) | A | Tabs, new tiles and charts. |
| MCP server, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Reads existing task data only. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes (low) | New query parameters on admin-only endpoints; the existing project-admin check covers them. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Read only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | ECharts modules already listed in `echarts.ts` (bar, line). |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README Analytics section updated. |

## Safety impact
None. Risks: a number that disagrees with its list, misleading date maths, slow page.
