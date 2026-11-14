---
title: "Search and jump"
summary: "The command palette (Cmd/Ctrl+K) that finds tasks and ideas on the server and boards, projects and pages on the client."
type: "feature"
tags: ["feature", "search"]
aliases: ["TT-046", "command palette", "cmdk"]
related: ["[[features/tasks]]", "[[features/ideas]]", "[[svc-search]]", "[[svc-tasks]]", "[[ui-projects]]"]
source: ["backend/app/services/search.py", "backend/app/api/search.py", "frontend/src/features/projects/CommandPalette.tsx", "frontend/src/lib/recent.ts"]
updated: 2026-11-14
---

# Search and jump

## What it does

![The command palette](../assets/search.png)

Press ⌘K (Ctrl+K), or click **Jump to…** in the sidebar (on a phone, in the top bar), and type. The palette finds, as you type:

- **Tasks** by key (`TT-31`, `tt-031`, `tt031`, or just `31` inside a project), by title, and by words
  in their description or output. The last word may be the start of a word ("webho" finds "webhooks").
  A key match comes first, then the project you are in.
- **Ideas** by title, or by number (`#472`, or just `472` inside a project). Every idea shows its number
  (`#472`) on its row, its card and in its dialog, where a click copies it.
- **Boards and projects**, and **Pages** (Ideas, Canvas, Settings, Home, All ideas, Claude sessions;
  Analytics and Roadmap only for project admins; Users and Security events only for those who may open
  them).

Each group shows at most five rows. Use the arrow keys and Enter: a task opens in its dialog on its board,
an idea in its dialog. Esc closes the palette. With nothing typed, it lists **Recent**, the last five task
dialogs you opened in this browser (kept per account), and the projects with their boards.

Tasks and ideas come from the server (`GET /api/search?q=&project=&limit=`), which returns only what you
may read, exactly as the boards do: other people's personal projects and projects you are not a member of
never appear, not even as a count. Archived projects are not searched.

## How it works

- **Server.** [`search`](../modules/svc-search.md): `GET /api/search?q=&project=&limit=` is read only and returns tasks and ideas. Access is only `permissions.visible_clause`; archived projects are excluded; a `project` hint the caller cannot see is ignored (same answer as none, never a 404).
- **Matching.** The words of `q` (word characters only reach `to_tsquery`), the last as a prefix, or a title `ILIKE`; keys and a bare number inside the hinted project; an idea by `#<id>` anywhere visible. Ordered: key match, hinted project, title match, `ts_rank`, `updated_at`; at most `limit` (5, up to 20) per group.
- **Index.** Task text goes through `tasks.search_vector()`, the expression of the GIN index `ix_tasks_search` (`models.TASK_SEARCH_SQL`, written as Postgres prints it back so `alembic check` is clean). Build any task text search with it, or the index is not used.
- **Client.** `CommandPalette.tsx` (opened from `Sidebar.tsx`) matches boards, projects and pages itself (`shouldFilter={false}`, so cmdk never filters the server rows again). Pages follow the roles. Recent (`lib/recent.ts`) is the last 5 task dialogs opened, in `localStorage` per account.
- **MCP.** No search tool of its own: `search_tasks` and `list_ideas` cover it.

## Source and tests

Source:

- [`backend/app/services/search.py`](../../backend/app/services/search.py)
- [`backend/app/api/search.py`](../../backend/app/api/search.py)
- [`frontend/src/features/projects/CommandPalette.tsx`](../../frontend/src/features/projects/CommandPalette.tsx)
- [`frontend/src/lib/recent.ts`](../../frontend/src/lib/recent.ts)

Module pages: [search](../modules/svc-search.md), [tasks](../modules/svc-tasks.md), [ui projects](../modules/ui-projects.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Tasks* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_search.py`](../../backend/tests/test_search.py)
- [`e2e/tests/search.spec.ts`](../../e2e/tests/search.spec.ts)

See also: [tasks](tasks.md), [ideas](ideas.md).
