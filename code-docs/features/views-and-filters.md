---
title: "Views and filters"
summary: "Client-side board filters kept in the URL, and saved views that store the same filter object as tabs on a board."
type: "feature"
tags: ["feature", "filters", "views"]
aliases: ["filters", "saved views"]
related: ["[[features/projects-and-boards]]", "[[features/assignee-and-personal-projects]]", "[[svc-views]]", "[[ui-board]]"]
source: ["frontend/src/lib/filters.ts", "frontend/src/lib/searchParams.ts", "frontend/src/features/board/FilterBar.tsx", "backend/app/services/views.py"]
updated: 2026-11-23
---

# Views and filters

## What it does

On a board, the filter bar (search, priority, tags, who created it, due date, assignee, milestone, your own
fields) can be saved as a **view** that appears as a tab. A filtered board is linkable, because its filters
live in the URL.

What is on screen lives in the URL too: an open task, idea or user panel, a canvas comment thread and the
selected note, the list behind an analytics number, the Administration page's view and search. Reloading the page,
or opening a copied link, shows the same thing, and Back closes a dialog you opened. The canvas
remembers where you left it (pan and zoom) in this browser.

## How it works

- **Filtering is client-side.** `src/lib/filters.ts` has a pure `matches`; the state lives in URL search params, so a filtered board is linkable. A saved view (`SavedView`, [`views`](../modules/svc-views.md)) stores the same `Filters` object as a tab.
- **Milestone filter.** `milestone=<id>|none`; its options are the milestones the board's tasks carry plus the project's for admins (non-admins cannot list milestones). The roadmap filters milestones on the server because lane rows are laid out there.
- **URL state.** What is open (task, idea, user panel), tabs, views and search text live in the URL (TT-057): `useDialogParam(name)` and `useSetSearchParam()` in `lib/searchParams.ts`. Back closes a dialog; a deleted or hidden id opens nothing and shows no error. Per-person preferences that are not "what I am looking at" go to guarded `localStorage` (collapsed columns, the sidebar, canvas pan and zoom).
- **Phones.** `FilterBar` becomes a `Filters - n` button opening a sheet.

## Source and tests

Source:

- [`frontend/src/lib/filters.ts`](../../frontend/src/lib/filters.ts)
- [`frontend/src/lib/searchParams.ts`](../../frontend/src/lib/searchParams.ts)
- [`frontend/src/features/board/FilterBar.tsx`](../../frontend/src/features/board/FilterBar.tsx)
- [`backend/app/services/views.py`](../../backend/app/services/views.py)

Module pages: [views](../modules/svc-views.md), [ui board](../modules/ui-board.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Saved views* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_boards.py`](../../backend/tests/test_boards.py)
- [`e2e/tests/url-filters.spec.ts`](../../e2e/tests/url-filters.spec.ts)
- [`e2e/tests/milestone-filter.spec.ts`](../../e2e/tests/milestone-filter.spec.ts)
- [`e2e/tests/reload-state.spec.ts`](../../e2e/tests/reload-state.spec.ts)

See also: [projects-and-boards](projects-and-boards.md), [assignee-and-personal-projects](assignee-and-personal-projects.md).
