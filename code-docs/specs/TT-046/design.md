---
title: "Design: TT-046"
summary: "Status: G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no new software item, no SOUP, no extension (D1); one index is an ordinary schema change."
type: "spec"
status: "done"
tags: ["spec", "tt-046"]
aliases: ["TT-046"]
related: []
updated: 2026-11-07
---

# Design: TT-046

_Status: G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR:
no new software item, no SOUP, no extension (D1); one index is an ordinary schema change._

## Approach

### Backend
- `services/tasks.py`
  - `KEY_RE` becomes `^\s*([A-Za-z][A-Za-z0-9]*?)-?0*(\d+)\s*$` (dash optional; the lazy prefix keeps
    `tt031` as `TT` + 31) and `key_condition` returns None for numbers above 2^31 - 1.
  - `SEARCH_TEXT` / `search_vector()`: `to_tsvector('simple', title || ' ' || description || ' ' || output)`
    written with literal SQL for `'simple'` and `' '` so the planner sees the index expression (bind
    parameters would not match it). `search_tasks` uses it instead of its inline expression.
- `models.Task.__table_args__`: `Index("ix_tasks_search", text(SEARCH_SQL), postgresql_using="gin")`, so
  test tables (built from the models) have it; migration `0020_task_search_index` creates and drops it.
- `services/search.py` (read only, no event, no activity):
  - `prefix_query(q)`: the words of `q` (`[^\W_]+`, lower case), `a & b & c:*`, or None.
  - `search(db, principal, q, project=None, limit=5) -> SearchOut`:
    - hint: `projects.get_project(project)`, `NotFound` → None (D11);
    - tasks: `select(Task, Column, Board, Project)` joined, `visible_clause(principal, Task.project_id)`,
      `Project.archived is false`, `or_(text match, title ILIKE, key_condition(q), bare number in hint)`,
      ordered by `case` key, `case` hint, `case` title, `ts_rank` desc, `updated_at` desc, `id` desc;
      `links.annotate` for `blocked`;
    - ideas: same visibility and archived rule, `to_tsvector('simple', title) @@ prefix` or title ILIKE,
      ordered by hint then `created_at` desc.
- `api/search.py`: `GET /search` with `q: str = ""`, `project: str | None`, `limit: int = Query(5, ge=1, le=20)`;
  mounted in the protected router (sign-in required, listed by `open_api_routes`).
- `schemas`: `SearchTask`, `SearchIdea`, `SearchOut`.
- `test_mcp_coverage.py`: `("GET", "/api/search")` excluded, reason: the palette's grouped search; MCP has
  `search_tasks` and `list_ideas` (D9).

### Frontend
- `lib/api.ts` `search(q, project, signal)`; `lib/queries.ts` `useSearch(q, project, enabled)` with key
  `["search", q, project]`, the query's `signal` (stale requests are cancelled), `keepPreviousData`.
- `lib/hooks.ts` (or local) `useDebounced(value, 150)`.
- `lib/recent.ts`: `recentTasks(user)`, `rememberTask(user, entry)`; `tt.recent.<username>`, at most 5,
  newest first, de-duplicated, parse checked, every access in try/catch.
- `TaskDialog.tsx` `TaskDetails`: `rememberTask` when it mounts for a task (board slug from the view's
  board list by the task's column).
- `features/projects/CommandPalette.tsx`: the dialog moved out of `Sidebar.tsx`. `Command shouldFilter={false}`;
  the client groups are filtered by `matchesAll(label, q)` (every word contained, case-insensitive) and
  capped at 5, current project first. Empty input: Recent, then today's navigation (projects → boards,
  Ideas, Settings; Everything). Typing: Tasks (key in mono, title, project › board › column, priority
  dot, Blocked and Done marks), Ideas (title, project, status), Boards and projects, Pages. Task →
  `/p/<slug>/b/<board>?task=<id>`; idea → `/p/<slug>/ideas?idea=<id>`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| One endpoint, two groups | The palette needs both at once; one request per keystroke. | Two endpoints (tasks, ideas): two requests and two debounces. | |
| Literal SQL in the indexed expression | The planner only uses an expression index when the query's expression is the same; bind parameters are not. | Generated `tsvector` column: a table rewrite for no gain. | |
| Prefix tsquery built from word characters only | No syntax errors from user text; prefix on the last word as the ticket proposes. | `websearch_to_tsquery` + `:*`: cannot add a prefix to its output. | |
| Invisible hint ignored | Same answer as no hint: nothing to tell apart (RISK-TT-046-02). | 404 like other project refs: a palette on a stale page would fail. | |
| Client filtering of boards and pages with `shouldFilter={false}` | cmdk's filter would also hide server rows; one rule for the client groups. | Two `Command` instances: two lists to navigate. | |
| Recent per account in `localStorage` | The ticket's proposal; per account for shared browsers (RISK-TT-046-03). | Server-side recent list: a table and endpoint for a convenience. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `services/search.py`, `api/search.py`, `schemas` | new | `GET /api/search?q=&project=&limit=` → `{tasks, ideas}` | REQ-TT-046-01..05 |
| `services/tasks.py` | `KEY_RE`, `key_condition`, `search_vector` | MCP `get_task`, board filter accept `tt031` | REQ-TT-046-02, -06 |
| `models.py`, `alembic/versions/0020_task_search_index.py` | GIN index | | REQ-TT-046-06 |
| `CommandPalette.tsx`, `Sidebar.tsx`, `lib/recent.ts`, `TaskDialog.tsx`, `lib/api.ts`, `lib/queries.ts` | palette | | REQ-TT-046-07..09 |
| README, CLAUDE.md | palette and endpoint | | |

## SOUP changes
None.
