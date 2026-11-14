---
title: "Design: TT-020"
summary: "Design of TT-020."
type: "spec"
status: "done"
tags: ["spec", "tt-020"]
aliases: ["TT-020"]
related: []
updated: 2026-11-03
---

# Design: TT-020

## Approach
Backend: `TaskRow` gains `parent_id` (TT-017 already adds priority, start and milestone). A new `board_rows(ctx)`
groups the existing item lists (`open_tasks`, `throughput_items`, `blocked_tasks`, `overdue_tasks`, `lead_items`,
and TT-018's rework items) by `columns[task.column_id].board_id` in one pass, so no extra context load. `KpisOut`
gains `boards: list[BoardRowOut]` (empty when a board filter is set) and `subtasks: SubtasksOut` (parents, fully
done, share, ready to close). New drill kinds `subtasks_done` and `ready_to_close`; the table's numbers use the
existing kinds with `board=<slug>`. Frontend: `BoardTable.tsx` and a subtask card on the Overview tab (TT-017's
tab infrastructure); a row click calls `setParam("board", slug)`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Group existing item lists by board | Sums and drill-downs agree by construction. | One `kpis()` call per board: N context loads, slow. | |
| Drill-down via existing kinds plus `board` | No new drill logic for the table. | New per-board drill kinds: duplicate code. | |
| Parent decides the filter (P2) | Subtasks may sit on other boards; the parent is what the person filters for. | Filter subtasks too: a parent could look done with hidden open subtasks. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/analytics.py` | `board_rows`, `subtask_items` | `KpisOut.boards`, `KpisOut.subtasks`; drill `subtasks_done`, `ready_to_close` | REQ-TT-020-01 to 05 |
| `schemas.py` | `BoardRowOut`, `SubtasksOut` | | REQ-TT-020-01, 05 |
| `features/analytics/BoardTable.tsx`, Overview | table, subtask card | `board=` on row click | REQ-TT-020-04, 06 |

## SOUP changes
N/A.
