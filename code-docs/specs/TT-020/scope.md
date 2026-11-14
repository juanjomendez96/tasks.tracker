---
title: "Scope: TT-020 Analytics (d): board comparison and subtask progress"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-020, slice d of TT-016. Milestone v1.0.0. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-020"]
aliases: ["TT-020"]
related: []
updated: 2026-11-03
---

# Scope: TT-020 Analytics (d): board comparison and subtask progress

_Change type: feature (released as `fix:`, patch). Ticket: TT-020, slice d of TT-016. Milestone v1.0.0. Status: draft for gate G1._

## Goal
Let a project admin compare the boards of a project side by side and see how parent tasks progress through their
subtasks, from the Overview tab of Analytics.

## Problem report
N/A (feature).

## Dependencies
| Ticket | Kind | Effect |
|---|---|---|
| TT-017 (slice a) | **Blocking** | Owns the Analytics tabs; this slice only adds to the Overview tab, so it is built on TT-017's branch or after it is merged. |
| TT-018 (slice b) | Soft (see P1) | Defines "sent back / rework". The board table's rework column reuses it. |

## Decisions already taken (TT-016, maintainer, 2026-11-03)
- D1 one PR per slice; D4 periods incl. 180/365 (from TT-017); D5 calendar days; v1.0.0.

## Decisions proposed by this spec (to confirm at G1)
| # | Question | Proposal |
|---|---|---|
| P1 | The board table's rework column needs TT-018's definition. | Build this slice after TT-018 is merged and include the column; if TT-018 is late, ship without the column and add it in TT-018. |
| P2 | Does the board filter apply to subtasks on another board than their parent? | The parent decides: a parent is in the numbers when it passes the filters; all its subtasks count, wherever they sit. |
| P3 | Which "WIP" per board? | Open tasks in columns that are neither the board's first column nor done, against the sum of those columns' WIP limits, plus how many columns are over their limit. |

## In scope
- **Board comparison table** on Overview, shown when no board filter is set: one row per board (board order) with
  open, done in period, in progress vs limits (P3), blocked, overdue, median lead time and rework rate (P1).
  Clicking a row sets the board filter; clicking a number opens its tasks.
- **Subtask progress** card on Overview: parents (tasks with at least one subtask) passing the filters, the share
  fully done (all subtasks in done columns), and "ready to close" (all subtasks done, parent still open), each
  with its drill-down.

## Out of scope
- Tabs and filters (TT-017), rework definition (TT-018), cross-project comparison (D3), nested subtasks (one level only).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/analytics.py`, `schemas.py`) | A | Per-board aggregates and subtask items. No migration. |
| Frontend (`features/analytics`) | A | Board table and subtask card on Overview. |
| MCP server, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | Existing admin-only endpoints. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Read only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README Analytics section. |

## Safety impact
None. Risks: per-board numbers that disagree with the page's own numbers, and a slow page with many boards.
