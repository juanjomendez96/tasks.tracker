---
title: "Design: TT-060"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR."
type: "spec"
status: "done"
tags: ["spec", "tt-060"]
aliases: ["TT-060"]
related: []
updated: 2026-11-07
---

# Design: TT-060

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR._

- `services/roadmap.py`: `_by_start(row) = (*_bar_dates(row.task), *_order(row))`, i.e. (start, due, board
  position, column position, task position, id). The bar loop sorts the dated rows by it instead of `_order`.
- `_lane_rows` is unchanged: it keeps the lane's order and moves each subtask right under its parent, so a
  parent's subtasks keep the start order among themselves.
- The unscheduled list keeps `PRIORITY_ORDER` then `_order`. The page draws rows as received.

## Rejected alternatives
- Sorting on the client: MCP `get_roadmap` would disagree with the page.
- A toggle between orders: D4.
