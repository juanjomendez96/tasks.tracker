---
title: "Design: TT-013"
summary: "Design of TT-013."
type: "spec"
status: "done"
tags: ["spec", "tt-013"]
aliases: ["TT-013"]
related: []
updated: 2026-11-03
---

# Design: TT-013

## Approach
A small hook `useCollapsedColumns(boardId)` in `features/board/collapsed.ts` keeps a set of column ids in
`localStorage` under `tt.collapsed.<boardId>` (guarded reads and writes, ids of deleted columns ignored).
`Board.tsx` passes `collapsed` and `onToggle` to each `Lane`. A collapsed `Lane` renders a narrow strip
(fixed width, vertical name, count, marks, Expand button) that keeps the same `useDroppable` id, so the
existing drag-end handler drops the card at the end of the column without changes.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| `localStorage` per board | D1: personal, per browser, no server change. | URL search params: would make a shared link collapse columns for the recipient. | |
| Same droppable id when collapsed | Dropping works with no change to the drag handler. | A separate drop target: duplicate logic. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `features/board/collapsed.ts` | new hook | `useCollapsedColumns(boardId) → { isCollapsed(id), toggle(id) }` | REQ-TT-013-04 |
| `features/board/Lane.tsx` | header button, collapsed strip | props `collapsed`, `onToggle` | REQ-TT-013-01, 02, 03, 05 |
| `features/board/Board.tsx` | wires the hook | | REQ-TT-013-01 |

## SOUP changes
N/A.
