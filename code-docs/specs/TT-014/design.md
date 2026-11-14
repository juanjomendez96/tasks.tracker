---
title: "Design: TT-014"
summary: "Design of TT-014."
type: "spec"
status: "done"
tags: ["spec", "tt-014"]
aliases: ["TT-014"]
related: []
updated: 2026-11-03
---

# Design: TT-014

## Approach
Frontend only, over the existing column API (`addColumn`, `updateColumn`, `reorderColumns`, `deleteColumn`).
`Board.tsx` knows the role (`project.my_role === "admin"`) and passes `canEdit` to each `Lane`. For admins the
header name becomes an `InlineText` (the click-to-edit component from `Inline.tsx`), and a "Column options"
menu button opens a small popover (Radix popover, already a dependency) with colour swatches, a WIP limit
field, a done switch, Move left/right and Delete. Delete reuses the `ConfirmDelete` component from Settings
(moved to `components/` so both use it). An `AddColumn` control renders after the last lane for admins.
Live updates come from the existing `column.*` SSE events, which already invalidate `board`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Popover menu per column | Keeps the header small; one place for the less frequent settings. | All controls inline in the header: crowded at lane width. | |
| Move left/right, no column drag | Reuses `reorderColumns`; no second dnd context next to card dragging. | Sortable columns with dnd-kit: conflicts with card drop targets (YAGNI). | |
| Reuse `ConfirmDelete` | Same rules and wording as Settings. | A new dialog: two ways to delete. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `features/board/Lane.tsx` | editable name, column menu | prop `canEdit`, `siblings` | REQ-TT-014-02 to 06 |
| `features/board/ColumnMenu.tsx` | new | popover | REQ-TT-014-03, 04, 05 |
| `features/board/Board.tsx` | `canEdit`, `AddColumn` | | REQ-TT-014-01, 06 |
| `components/ui/confirm-delete.tsx` | moved from Settings | | REQ-TT-014-05 |

## SOUP changes
N/A.
