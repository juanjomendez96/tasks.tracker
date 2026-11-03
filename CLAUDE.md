# Tasks Tracker

Personal agentic Kanban: projects → boards → columns → tasks, plus ideas and Claude session logs. Claude reads/writes the board through an MCP server (`/mcp`); the UI shows changes live via SSE. Everything runs in Docker.

@AGENTS.md

The working agreements in [AGENTS.md](AGENTS.md) (TDD, KISS, YAGNI, definition of done) apply to every change.

## Further docs
- [docs/architecture.md](docs/architecture.md): containers, layering, how a change reaches the UI, auth, the MCP mount.
- [docs/data-model.md](docs/data-model.md): every entity, how they relate, task keys, subtasks and links.
- [docs/mcp-tools.md](docs/mcp-tools.md): every MCP tool with its arguments.
- [docs/samd/sdlc.md](docs/samd/sdlc.md): the SDLC guide (written on another branch).

## Stack
- `backend/`: FastAPI, async SQLAlchemy 2 + asyncpg, Alembic, PostgreSQL 17, `mcp` SDK (`MCPServer`). Managed with uv.
- `frontend/`: React 19 + Vite + TS + Tailwind v4, TanStack Query, dnd-kit, Radix. Hand-written shadcn-style components in `src/components/ui`. All design tokens live in `src/theme.css`. TypeScript 7: no `baseUrl` (use relative `paths`).
- Live updates: services publish SSE events; `src/lib/sse.ts` invalidates TanStack queries. Dev UI proxies `/api` to the api container via Vite.
- `mcp` SDK is 2.x: use `MCPServer` (not FastMCP) and raise `ToolError` (see `tool` decorator in `mcp_server.py`) or Claude only sees a generic error.
- `.agents/skills` + `make skills-sync`: skill management, unrelated to the app.

## Data model
- A **project** has several **boards**; a board has **columns** and **saved views** (filter tabs); tasks live in columns. `Task.project_id` is kept (denormalised) so project-wide search, fields and cross-board moves need no join.
- Project-wide: custom **field definitions** (values in `Task.fields` JSONB, validated by `services/fields.py`), **tag colours** (`Tag`; tasks keep plain `text[]` tags), accent colour and priority colours (`Project.settings`).
- Every task has a **key** like `TT-001`: `Project.key` (derived from the name, editable in settings, unique) plus `Task.number`, a per-project counter (`Project.task_counter`, handed out atomically in `create_task`, never reused after a delete). The key is computed (`Task.key`, via the always-joined `Task.project`), so renaming a key renames every task. Boards play no part in it. REST paths still use the numeric `id`; MCP tools and the search box also accept keys (`tasks.resolve_id`, `tasks.key_condition`).
- Tasks also carry `output` (markdown result), `pull_requests` (list of http(s) URLs; `add_pull_request` appends, `update_task` replaces) and typed **links** (`TaskLink`, `services/links.py`). A relationship is stored once as `source -> target` with a canonical type; the API speaks in perspective kinds (`blocked_by`, `caused_by`, ...) that map to it. Links stay within one project, never to the task itself, and `relates_to` is symmetric (one row per pair). `Task.link_count` / `Task.blocked` are transient attributes set by `links.annotate()` for board and task responses.
- **Subtasks**: `Task.parent_id`. One level only (a subtask cannot have subtasks, a task with subtasks cannot become one), same project, any board; each subtask has its own key and column. Deleting the parent keeps its subtasks as normal tasks (`ON DELETE SET NULL`). `Task.subtask_count` / `subtasks_done` (done = in a done column) are set by `links.annotate()` next to `link_count`. Nothing completes the parent automatically. A subtask is a normal task (its own card, fields, links, comments); `parent_key` on `TaskOut` (set by `annotate`) lets its card say whose it is, and `GET /tasks/{id}/subtasks` returns `SubtaskOut` (the task plus its board and column) so the parent's dialog can show a card's worth of facts per row.
- **Comments** (`Comment`, `services/comments.py`): a markdown thread per task, author `user` or `claude`, oldest first, deleted with the task. Claude leaves what a session found out with `add_comment` (and reads them back in `get_task`). Adding one is recorded in the history; there is no editing. A comment belongs to exactly one target, a task or a canvas note (`ck_comments_one_target`); note comments use the same service through `list_note_comments` / `add_note_comment`.
- A task's **history** is its `ActivityLog` rows read back by `GET /tasks/{id}/activity` (`tasks.list_activity` turns them into sentences). `update_task` records only fields that really changed; a link is recorded on both tasks, each in its own wording. New task events should go through `events.record` with a payload `_summary` knows how to read.
- The task dialog (`TaskDialog.tsx`) has no edit mode: every element is click-to-edit in place (`Inline.tsx`: `InlineText`, `InlineMarkdown`, `PickBadge`, `InlineAdd`) and each change is one `PATCH` of just that field, which is also what the history records. Left: title, description, output, subtasks, linked tasks, comments. Right rail: properties (task key with copy, column, priority, due date, blocked, tags), pull requests, custom fields, creator, history. New properties of a task should follow the same click-to-edit pattern. Ideas use the same pattern and layout (`features/ideas/IdeaDialog.tsx`, reusing `Inline.tsx` and `TaskLayout.tsx`); a new idea only asks for a title and a project (`NewIdeaDialog`) and then opens like any other. Both dialogs use the near-full-screen `xl` size of `Dialog`.
- **Ideas** always belong to a project and are promoted onto a board (one task, or several via `titles`); `Task.idea_id` links back. Never reintroduce `promoted_task_id`.
- **Roadmap** (`services/roadmap.py`, read only) and **milestones** (`services/milestones.py`, per project, a task has at most one, deleted milestones keep their tasks). `Task.start_date` and `Task.milestone` follow the click-to-edit pattern in the dialog; the roadmap and milestone changes are project-admin only.
- **Canvas** (`services/canvas.py`): one per project, notes and groups, every member reads it, admins and editors change it, reviewers comment. A group move shifts its notes on the server in one transaction; last move wins. Notes are dragged with pointer events, no extra library. A note's toolbar and resize handle are mounted only while it is hovered, focused or selected (each note is focusable, so Tab reaches them): keep per-note markup small, a canvas holds hundreds.
- Board APIs address boards by slug or id; omitted board means the project's first board.
- Project admins edit columns on the board (TT-014): the name is an `InlineText`, `ColumnOptions.tsx` is a dialog (colour, WIP limit, done, move left/right, delete with a target column), and `AddColumn` follows the last lane. `canEdit` comes from `my_role` in the projects list; the server still checks `administer`. It uses the same column API as Settings → Columns, which stays.
- Collapsed columns (`features/board/collapsed.ts`) are a per-person view preference in `localStorage` (`tt.collapsed.<boardId>`), never on the server or in the URL; every storage access is guarded. A collapsed lane keeps its droppable, and the board's collision rule prefers a collapsed strip under the pointer (`collision` in `Board.tsx`).

## Accounts, roles and auth
- Every caller is a principal (user, application role, channel `ui`/`api`/`claude`). Browsers use the `tt_session` cookie with `X-CSRF-Token` on writes; scripts and Claude use a personal token as bearer. There is no shared token.
- Access is decided only in services, via `permissions.authorize` and `permissions.visible_clause`; routers, MCP tools and the UI never decide. A project the person cannot see is a 404, not a 403.
- Project access is changed from three places, all with the same members API (no separate grant endpoint): a project's Settings → Members (picks people from `GET /projects/{id}/member-candidates`), the user panel on the Users page (`features/admin/UserPanel.tsx`), and the Users page's Access view (people × every project, from `GET /projects/access`, which also gives each project's number of admins). Shared helpers live in `features/admin/access.tsx`; removing access always asks first.
- Leaving the application is two steps: **disable** (signs out, revokes tokens, keeps memberships; enable undoes it), then **remove** (`POST /users/{id}/remove`, only on a disabled account: deletes every project and board membership, one `user.removed` security event). `UserOut.removed` is derived (disabled and in no project), there is no column. Nobody disables or removes themselves, and the last enabled application admin stays (decided in `services/users.py`, shown in the UI).
- Application admins manage access to every project (TT-026): the members service checks `projects.get_project_for_access` (application admin, else project admin), which opens a project's members, never its content; every other service keeps `get_project`. A project may have no admin: there is no one-admin rule, the UI asks first and warns (`NoAdminWarning` in `features/admin/access.tsx`), and `create_project` takes the first admin as optional.
- Every `/api` route depends on `Depends(current_principal)` except the sign-in steps; a test lists the routes. New events: `events.record(db, ..., principal, payload)` and `events.publish(event, data, project_id)`, so the stream can filter per subscriber.
- Security events go through `audit.security_event` with ids and action names only: never a password, code, token or secret.
- `activity_log` is append-only, enforced by a trigger. Users are disabled or removed (memberships dropped), never deleted, so the history keeps their names.
- Backend test fixtures: `client` (signed-in admin), `make_user`, `as_user`, `give_totp`, `frozen_clock`. MCP tests call tools through `mcp_helpers.call`.
- e2e global setup signs in as an admin from `E2E_ADMIN_*` (or `TRACKER_ADMIN_*` in `.env`), creates a per-run account and personal token, and teardown disables the account.

## Releases
- Versioning is automatic: PR titles are Conventional Commits (`fix:` patch, `feat:` minor, `feat!:` major; `docs:`, `chore:`, `ci:`, `test:`, `refactor:` do not release) and PRs are squash-merged, so the title decides the bump. Do not use `feat:` in a commit unless a minor release is intended.
- Never edit `CHANGELOG.md` or the `version` in `backend/pyproject.toml` / `frontend/package.json` by hand; `.github/workflows/release.yml` does it via `scripts/set_version.py`. Mimics the setup in `/Users/juanjomendez/code/claude.skills`.
- Release tooling tests: `python3 -m unittest discover -s tests` (stdlib only, runs on the host without Docker).
- `alembic check` runs in CI: a model change needs a migration that matches it (tests build tables from the models, so they will not notice drift).

## Browser tests and evidence
- `e2e/` is a Playwright package that drives the running stack (`make e2e`; first `make e2e-install`). Tests seed their own project via `seedProject()` in `e2e/helpers.ts` and delete it in `afterAll`; never rely on or modify the user's real projects. Prefer role/label selectors, and `expect.poll` for anything that reads the API right after a click.
- A UI change needs a test and a screenshot: call `evidence(page, "kebab-name")` at the state worth showing, then `make evidence` attaches the PNGs to the PR as a comment (`scripts/publish_evidence.py`, images pushed to the `pr-evidence` branch). Look at the PNGs yourself (Read tool) before posting; they are the only way to see the UI in a session without a browser tool.
- The `e2e` job in `ci.yml` does the same on every same-repo PR, so the PR comment stays current with each push.

## Commands
- `make up` / `down` / `logs`: docker compose lifecycle (`up` creates `.env` from `.env.example`, with a generated `TRACKER_SECRET_KEY` and admin password, printed once)
- `make admin-qr`: prints the QR code for `TRACKER_ADMIN_TOTP_SECRET`
- `make migrate`, `make test`, `make fmt`, `make shell-db`
- New migration: `docker compose run --rm --no-deps -v "$PWD/backend/alembic:/app/alembic" api alembic revision --autogenerate -m "msg"`

## Conventions
- api and db are only ever published on 127.0.0.1; only the UI port follows `BIND_ADDRESS` (opt-in LAN access).
- Business logic lives in `app/services/*`. Routers (`app/api`) and MCP tools (`app/mcp_server.py`) are thin wrappers that call services. Never put logic in routers.
- Services take an `AsyncSession` and the principal as the second argument, check the role, commit, write an `ActivityLog` row and publish an SSE event.
- Deleting a board or column never drops tasks silently: services raise `Invalid` unless `move_to` is given (boards also accept an explicit `delete_tasks=true`, never combined with `move_to`). Keep it that way, and keep destructive structure changes (delete board/column/field) out of MCP.
- Custom field values are validated against the project's definitions; unknown keys are an error (typos must not vanish). On task update, `fields` merges and a null value clears a key.
- Frontend filtering is client-side (`lib/filters.ts`, pure `matches`), state lives in URL search params so a filtered board is linkable; saved views store the same `Filters` object.
- To change one URL search param, use `useSetSearchParam()` (`lib/searchParams.ts`): it builds from `window.location.search`, so two quick changes both stick. Never build the next params from the rendered `params` (TT-015: the second change wrote the first one's old value back).
- Colours: project accent and priority colours are applied as CSS variables by `ProjectLayout`; theme presets are `html[data-preset]` blocks in `theme.css` and must define the full token set for light and dark.
- A scrolling page container (`overflow-y-auto`) must also be `relative`: otherwise absolutely positioned children such as `sr-only` labels are placed against the document, which then grows and scrolls the whole page instead of the list (this broke the Ideas list).
- The app sidebar (`Sidebar.tsx`) collapses to an icon rail; the choice is kept in `localStorage` on wider screens, while a phone (< 768px) always starts collapsed, shows the open sidebar over the page and closes it on navigation. Anything new in the sidebar needs an icon-only form for the collapsed rail.
- The right rail of the task and idea dialogs is sticky (`TaskLayout.tsx`) and scrolls on its own when taller than the dialog.
- Motion is short and subtle: use the `animate-fade-in/out` and `animate-pop-in/out` tokens from `theme.css` (dialogs open and close with them, cards pop in when they mount, inline editors fade in). Never add an animation that ignores `prefers-reduced-motion`: the reduce block in `theme.css` turns all animations and transitions off.
- Task order uses fractional `position` floats; only the moved row is updated.
- Migrations with data backfills are written by hand (see `0002`), rehearsed on a restored copy of the dev DB, and take a `pg_dump` first.
- `uvicorn` runs with `--timeout-graceful-shutdown 2`: an open SSE tab otherwise blocks auto-reload forever.
- Tests run against a real Postgres (the compose `db`), not mocks.
- Use ruff (line length 100). Do not reintroduce `ORJSONResponse` (deprecated in current FastAPI).
- Analytics lives in `services/analytics.py`: read-only, no table. Each KPI is a list of items and its number is that list's length, so drill-down and number agree. The page never computes a KPI, and only project admins may read it (checked in the service). A new KPI needs a backend test per definition, with its REQ id in the test name.
- The Analytics page has tabs (`TABS` in `AnalyticsPage.tsx`, `tab=` in the URL): a new tab is one entry with an id, a label and a `render({ kpis, onPick, drill })`. Overview holds TT-009's tiles and charts plus completion, done by and lead trend; Dates (`DatesTab.tsx`) holds due dates and milestones. Drill-down kinds take `group`, `days`, `bucket` or `milestone`, and a `DrillRow` may carry `days`.
- Charts use the ECharts wrapper (`features/analytics/Chart.tsx`) and import only from `features/analytics/echarts.ts`, only the tree-shaken modules listed there (`tests/test_echarts_soup.py` checks it). Animation comes from the reduced-motion setting through the wrapper, and stops on `beforeprint`.
- Export (TT-022): `GET /projects/{ref}/analytics/export.csv?kind=…` returns one list as CSV via `services/export.py` (`analytics_csv` calls `analytics.drill`, the same function as the drill-down, so a file always matches the page; `to_csv` writes BOM, CRLF and formula-safe cells; each export is an `analytics.exported` security event with filters only). Each entry of `TABS` lists its own `exports` (`OVERVIEW_EXPORTS`, `DATES_EXPORTS` in `features/analytics/ExportMenu.tsx`), and the header's `ExportMenu` shows the current tab's; a new list needs its own export `kind` in `analytics_csv`, and its drill parameters (`group`, `days`, `bucket`, `milestone`) pass through `export.csv` unchanged. Paper: `print:hidden` on app chrome, `PrintHeader` on the page, `@media print` rules in `theme.css`.
- The roadmap timeline is one ECharts custom series (`CustomChart`, registered in `features/analytics/echarts.ts`). Its drag reads pointer events on the chart itself, outside React state. The page is a lazy chunk: `RoadmapRoute.tsx` starts its queries while the chunk loads, and `ProjectLayout` preloads the chunk in idle time for project admins. Pages that need a project's tags use `useTags` (`GET /projects/{id}/tags`), never a board view.