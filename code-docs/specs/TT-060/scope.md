---
title: "Scope: TT-060 Roadmap: order the rows by start date, earliest at the top"
summary: "Change type: behaviour change, released as fix: (patch). Ticket: TT-060 (created by the maintainer). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-060"]
aliases: ["TT-060"]
related: []
updated: 2026-11-07
---

# Scope: TT-060 Roadmap: order the rows by start date, earliest at the top

_Change type: behaviour change, released as `fix:` (patch). Ticket: TT-060 (created by the maintainer).
Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md._

## Goal
Inside each board lane of the roadmap, rows go by start date, earliest at the top, so the bars form a
staircase down and to the right.

## Problem report
- **Observed:** bars inside a lane follow board order (column, then card position, `_order`); a task starting
  next month can sit above one that started last week.
- **Expected:** the earliest start at the top.
- **Reproduce:** two dated tasks on one board, the later-starting one higher in the board; open Roadmap.

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Main key | The bar's start as drawn (`_bar_dates`): the start date, else the creation day, never after the due date. |
| D2 | Ties | The due date, then the old board order (`_order`: board, column, position, id). |
| D3 | Subtasks | Still directly under their parent when the parent is in the lane (`_lane_rows`); a parent's subtasks go by start among themselves. |
| D4 | Switch between orders | None (maintainer's default, YAGNI). |
| D5 | Unchanged | Lane order (`Board.position`), the unscheduled list (priority first), MCP `get_roadmap` returns the same order. |

## In scope
`services/roadmap.py` sort key; backend and Playwright tests; the roadmap bullet in CLAUDE.md.

## Out of scope
A toggle, a client-side sort, changing lane order, the unscheduled list or the ideas panel.

## Affected software items
`backend/app/services/roadmap.py`.

## Regulatory impact screen
Class A. No new component, no storage change.
