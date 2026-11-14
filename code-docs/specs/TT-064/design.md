---
title: "Design: TT-064"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no new software item, SOUP or store (the visit time is one more key in an existing JSONB column)."
type: "spec"
status: "done"
tags: ["spec", "tt-064"]
aliases: ["TT-064"]
related: []
updated: 2026-11-07
---

# Design: TT-064

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: no new
software item, SOUP or store (the visit time is one more key in an existing JSONB column)._

## Data
No migration. `users.preferences` gains `last_seen: {"<project id>": "<ISO time>"}`, written by
`home.record_visit` with one statement, so a concurrent theme change is never overwritten by it:

```sql
UPDATE users SET preferences = preferences
  || jsonb_build_object('last_seen', coalesce(preferences->'last_seen', '{}') || jsonb_build_object(:pid, :at))
WHERE id = :me
```

`preferences.get_preferences` returns only `theme` and `mode` (it no longer spreads every stored key), and
`PATCH` keeps refusing unknown keys, so `last_seen` is neither shown nor set there.

## Service (`services/home.py`, read only apart from `record_visit`)
- `record_visit(db, principal, project_id)`: only for `principal.channel == "ui"`; the statement above with
  `clock.now()`; the caller commits. Called by `boards.board_view` after its access check, then commit.
- `home(db, principal, tz="UTC") -> HomeOut`:
  - `work = my_work.list_my_tasks(db, principal, "open")` (the To do list itself).
  - **Highlights** (D11): local `today` from `tz` (an unknown zone is `Invalid`, as Analytics). For each task
    of `work`: overdue `due < today`, due today `due == today`, due this week `today < due <= today + 7`;
    in progress when its column is not the first (lowest position) of its board (`MyBoardOut.columns`);
    blocked = `TaskOut.blocked`; blocking = an open task of mine that is the source of a `blocks` link to an
    open task (one query).
  - **Projects** (D9): `projects.list_projects` (visible, not archived) ∩ my memberships, personal excluded.
    Per project: open count (one grouped query: tasks in non-done columns), assigned to me (count of `work`
    tasks per project), first board slug (one query), `last_seen` from preferences, `changed` (one grouped
    query over `activity_log` task rows of those projects after each project's `last_seen`, excluding
    `actor_user_id == me AND actor == 'user'`). For `my_role == "admin"`: `ctx = analytics._context(db,
    principal, project.id, analytics._filters(30, None, None, tz))`, then `throughput =
    len(throughput_items(ctx))`, `overdue = len(overdue_tasks(ctx))`, `wip = _wip(ctx)` (total, over limit).
  - **Changes** (D12): `activity_log` rows with entity `task` whose task is in a visible project and
    (`assignee_id == me` or has a `created` row by me), not my own app change, newest 10; the sentences come
    from `tasks.activity_out(db, rows)` (extracted from `list_activity`, which now uses it too).
  - **Mentions** (D13): `notifications.list_mine(db, principal, 5)` items of kind `mention`.

## Schemas
`HomeTask {id, key, title, due_date, project_slug, board_slug}`, `HomeHighlights {overdue, due_today, due_week,
in_progress, blocked, blocking: list[HomeTask]}`, `HomeKpis {period, throughput, overdue, wip, wip_over_limit}`,
`HomeProject {id, slug, key, name, color, my_role, board_slug, open_tasks, assigned_to_me, last_seen, changed,
kpis}`, `HomeChange {id, action, actor, actor_name, summary, created_at, task: HomeTask}`, `HomeOut {highlights,
projects, changes, mentions: list[NotificationOut]}`.

## REST and MCP
- `GET /api/me/home?tz=UTC` → `HomeOut` (`api/me.py`, thin).
- `my_work.list_my_tasks` loads each board with its columns and calls `column_rules.refusals` for its tasks (D16).
- MCP `get_home(tz="UTC")` → `HomeOut` as JSON; coverage `("GET", "/api/me/home"): "get_home"`; a row in
  `docs/mcp-tools.md`. MCP's channel is `claude`, so no visit is recorded.

## Frontend
- `features/home/Home.tsx` (route `/`): header "Home"; a fixed layout: on `xl` two columns (To do on the left,
  My projects then Recent activity on the right, `w-[26rem]`), else one column in the same order; phones one
  column (`max-md:` padding only).
- `features/home/ToDo.tsx`: My work's page body moved here (grouping, Show, `FilterBar`, column picker,
  `?task=` dialog, "New personal task"), headed "To do", with a highlights strip above it (chips per kind
  with counts, each task a link to `/p/<slug>/b/<board>?task=<id>`). The picker adds "(not allowed)" and the
  reasons as a title for refused columns, as the phone picker on the board.
- `features/home/ProjectCards.tsx`: cards (accent dot in the project colour, key, name, role, Open, Mine,
  "N changes since your last visit" / "No changes since your last visit" / "Not opened yet", admin row:
  "Done (30 days)", "Overdue", "Over WIP limit"), each card a link to `/p/<slug>/b/<board>`; the empty state
  "You are not a member of any project yet" with "Create a project" for application admins.
- `features/home/RecentActivity.tsx`: three lists, Changes, Mentions, Recently opened (`recentTasks(me)`),
  each item a link to the task on its board.
- `App.tsx`: `/` → `Home`; `/me` → `MeRedirect` (`<Navigate to={{ pathname: "/", search }} replace />`);
  `features/me/MyWork.tsx` deleted; old `Home` (redirect and "No projects yet") deleted.
- `Sidebar.tsx`: Workspace starts with `{ to: "/", icon: <House />, label: "Home", end: true }`; "My work" gone.
  `CommandPalette.tsx`: page "Home" → `/`.
- `lib`: `api.home(tz)`, `useHome()` (`["home"]`), types; `sse.ts` refreshes `home` with `my-work`.

## Rejected alternatives
- A `project_visits` table with a migration: one JSONB key does the job; nothing else queries visits.
- Recording a visit from a separate `POST` called by the board page: two requests and one more route for what the board load already knows.
- Counting visits from MCP or tokens: Claude reading a board would hide changes the person never saw.
- Highlights computed in the browser: Claude (`get_home`) needs them too, and "blocking" needs a query.
- Calling `analytics.kpis` for each admin project: computes every KPI; the three lists are enough and are the same functions.
- Embedding the whole To do list in `HomeOut`: the Show control needs open/done/all, which `GET /api/me/tasks` already serves.
- Keeping My work next to Home: D5.
