---
title: "Projects and boards"
summary: "Projects hold several boards of columns and tasks, with saved views, settings, members and a header that picks the board; this is how they are stored, who may change them and where the code lives."
type: "feature"
tags: ["feature", "projects", "boards"]
aliases: ["TT-031", "TT-014", "TT-038"]
related: ["[[features/column-rules]]", "[[features/views-and-filters]]", "[[features/users-and-roles]]", "[[features/tasks]]", "[[svc-projects]]", "[[svc-boards]]", "[[svc-views]]", "[[svc-memberships]]", "[[ui-board]]", "[[ui-projects]]", "[[0010-use-radix-dropdown-menu]]"]
source: ["backend/app/services/projects.py", "backend/app/services/boards.py", "backend/app/api/projects.py", "backend/app/api/boards.py", "frontend/src/features/board/Board.tsx", "frontend/src/features/projects/ProjectLayout.tsx", "frontend/src/features/settings/Settings.tsx"]
updated: 2026-11-14
---

# Projects and boards

## What it does

![A project board with columns and cards](../assets/board-light.png)

A project holds several boards, and every board has its own columns and saved views. The board menu at
the start of the project header shows the current board; open it (click, or Enter / Arrow Down from the
keyboard) to switch to any board of the project, in board order. Project admins also find **New board**
there. Ideas, Canvas, Roadmap and Analytics are the tabs next to it. Open a project's gear icon
(**Project settings**) to change it:

- **Boards**: add, rename, recolour, reorder. Deleting a board moves its tasks to another board, or
  deletes them with it if you choose. A project always keeps at least one board.
- **Delete project** (bottom of the page): removes everything in it. You type the project name to confirm.
- **Columns** of each board: rename, recolour, reorder by dragging, WIP limits, "counts as done". Project
  admins can also do this on the board itself: click a column's name to rename it, use its options button
  (colour, WIP limit, counts as done, move left or right, delete) and **Add column** after the last one.
  Deleting a column asks where its tasks go; no task is ever deleted. Others see the board without these
  controls.
- **Rules** of each board: conditions a task must meet to enter a column (see Column rules below).
- **Custom fields** shared by all boards of the project: text, number, choice, date, checkbox, link. Each
  one applies to **Tasks**, **Ideas** or **Tasks and ideas** (set when you add it and changeable on its row;
  narrowing or deleting one asks first and removes its values where it no longer applies).
- **Tag colours** and **priority colours**, and the project's **accent colour**.
- **Key**: the prefix of the project's task keys (see below).

On a board, the « button in a column header collapses that column to a narrow strip that keeps its name,
task count, done tick and WIP warning; » expands it again. You can still drop a card on a collapsed
column. Collapsing is your own view: it is remembered per board in your browser, and nobody else's board
changes.

## How it works

- **Data.** A `Project` has several `Board`s; a board has `Column`s and `SavedView`s; tasks live in columns. `Task.project_id` is kept on the task (denormalised) so project-wide search, fields and cross-board moves need no join. See [data model](../data-model.md).
- **Services.** [`projects`](../modules/svc-projects.md) (slug, key, default columns, the personal project, the access list) and [`boards`](../modules/svc-boards.md) (boards, columns, `board_view`, which builds what the page draws). Every call takes the principal and asks [`permissions`](../modules/svc-permissions.md); a project the person cannot see is a 404, not a 403.
- **Deleting.** A board or column is never deleted with tasks silently: the service raises `Invalid` unless `move_to` is given (boards also take an explicit `delete_tasks=true`, never combined with `move_to`). MCP may delete a board, column or field only with `confirm=true`.
- **Task order.** Tasks use fractional `position` floats; only the moved row is updated.
- **Board menu.** The project header picks the board from a dropdown (`BoardMenu` in `ProjectLayout.tsx`, on the Radix wrapper `components/ui/dropdown-menu.tsx`, [ADR-0010](../adr/0010-use-radix-dropdown-menu.md)). Admins edit columns on the board itself (`ColumnOptions.tsx`) with the same column API as Settings.
- **Live updates.** Services publish `board.*`, `column.*`, `project.*` events; `src/lib/sse.ts` invalidates the TanStack queries, so every open screen redraws.
- **Addressing.** Board APIs take a slug or an id; an omitted board means the project's first board.

## Source and tests

Source:

- [`backend/app/services/projects.py`](../../backend/app/services/projects.py)
- [`backend/app/services/boards.py`](../../backend/app/services/boards.py)
- [`backend/app/api/projects.py`](../../backend/app/api/projects.py)
- [`backend/app/api/boards.py`](../../backend/app/api/boards.py)
- [`frontend/src/features/board/Board.tsx`](../../frontend/src/features/board/Board.tsx)
- [`frontend/src/features/projects/ProjectLayout.tsx`](../../frontend/src/features/projects/ProjectLayout.tsx)
- [`frontend/src/features/settings/Settings.tsx`](../../frontend/src/features/settings/Settings.tsx)

Module pages: [projects](../modules/svc-projects.md), [boards](../modules/svc-boards.md), [views](../modules/svc-views.md), [memberships](../modules/svc-memberships.md), [ui board](../modules/ui-board.md), [ui projects](../modules/ui-projects.md), [ui settings](../modules/ui-settings.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Projects and boards* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_boards.py`](../../backend/tests/test_boards.py)
- [`backend/tests/test_api.py`](../../backend/tests/test_api.py)
- [`backend/tests/test_project_access.py`](../../backend/tests/test_project_access.py)
- [`e2e/tests/projects.spec.ts`](../../e2e/tests/projects.spec.ts)
- [`e2e/tests/board-columns.spec.ts`](../../e2e/tests/board-columns.spec.ts)
- [`e2e/tests/columns.spec.ts`](../../e2e/tests/columns.spec.ts)
- [`e2e/tests/board-switcher.spec.ts`](../../e2e/tests/board-switcher.spec.ts)
- [`e2e/tests/reload-state.spec.ts`](../../e2e/tests/reload-state.spec.ts)

Decisions: [ADR-0010](../adr/0010-use-radix-dropdown-menu.md).

See also: [column-rules](column-rules.md), [views-and-filters](views-and-filters.md), [users-and-roles](users-and-roles.md), [tasks](tasks.md).
