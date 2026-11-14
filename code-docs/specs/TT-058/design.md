---
title: "Design: TT-058"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no new software item, third-party component or storage change."
type: "spec"
status: "done"
tags: ["spec", "tt-058"]
aliases: ["TT-058"]
related: []
updated: 2026-11-07
---

# Design: TT-058

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no new
software item, third-party component or storage change._

## Backend (`services/ideas.py`)
- `_scoped(...)`: the access and filter part shared by `list_ideas` and `counts` (project → `get_project`,
  else `visible_clause`; tag contains; inventor username → `inventor_id`).
- `_progress(db, idea_ids)`: one query `Task ⋈ Column ⋈ Board` for all ideas → `{idea_id: [IdeaTaskRef]}`
  (`key` and `done = Column.is_done` added to `IdeaTaskRef`). `list_ideas` and `idea_detail` use it.
- `IdeaOut` gains `tasks: list[IdeaTaskRef] = []` and `tasks_done: int = 0`; `task_count` stays.
- `counts(...)`: one `GROUP BY status` over the scoped ideas, plus one query for `done`: promoted ideas with
  at least one task and none outside a done column. Returns `IdeaCountsOut`.
- Route `GET /api/ideas/counts` (declared before `/{idea_id}`); `list_ideas` gains `inventor`. MCP coverage
  maps the route to `list_ideas`; MCP `list_ideas` gains `inventor`.

## Frontend
- `features/ideas/status.tsx`: `STATUSES` (label, token, empty text), `displayStatus(idea)` (Done when all
  tasks are done), `StatusBadge`, `StatusMenu` (dropdown-menu radio items), `useStatusChange()` returning
  `{ change(idea, status), dialogs }`: PATCH, Make tasks for promoted (D7), `ConfirmDialog` when leaving
  promoted (D8). The list menu, the board drop and the phone picker all call `change`.
- `features/ideas/IdeasBoard.tsx`: `DndContext` with the board's sensors, one droppable lane per status (the
  board's lane look), cards with `useDraggable`; on a phone `ColumnSwitcher` (prop type widened to
  `{id, name, tasks}`) and a "Move to status" select per card.
- `Ideas.tsx`: tabs with counts (`useIdeaCounts`), the List / Board switch (`view`), inventor filter, rows with
  the badge menu, progress line, clean preview (`lib/markdown.ts` `plainText`). The board view fetches all
  statuses.
- `IdeaDialog.tsx`: the status picker shows the badge.

## Rejected alternatives
- Counts computed in the browser from the all-ideas list: the ticket asks for server counts.
- A stored `done` status: D3, D4.
- Rendering markdown in the preview: links inside the row's button would nest interactive content.
- dnd-kit sortable in lanes: ideas have no position (D11), `useDraggable` is enough.
