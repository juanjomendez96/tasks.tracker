---
title: "Design: TT-041"
summary: "Status: G3 approved by the main session on the maintainer's behalf on 2026-11-07, with ADR-0012."
type: "spec"
status: "done"
tags: ["spec", "tt-041"]
aliases: ["TT-041"]
related: []
updated: 2026-11-07
---

# Design: TT-041

_Status: G3 approved by the main session on the maintainer's behalf on 2026-11-07, with ADR-0012._

## Data (migration 0018, no backfill)
- `tasks.assignee_id` integer, nullable, FK `users.id` (no `ON DELETE`: users are never deleted), indexed.
  `Task.assignee_user` is a joined, view-only relationship; `Task.assignee` (property) is the username.
- `projects.personal_owner_id` integer, nullable, FK `users.id`, **unique** (one personal project per person).
  `Project.personal` (property) is `personal_owner_id is not None`.

## Access rule (`services/permissions.py`, ADR-0012)
```dot
digraph personal_rule {
  rankdir=LR;
  node [shape=box, style=rounded, fontname="Helvetica", fontsize=11];
  ask   [label="project_role(person, project)"];
  pers  [label="personal_owner_id set?", shape=diamond];
  owner [label="admin if person is the owner\nelse None (404)"];
  usual [label="membership role,\nelse auditor for app auditors"];
  ask -> pers;
  pers -> owner [label="yes"];
  pers -> usual [label="no"];
}
```
- `project_role` reads the owner and the membership in one query; for a personal project the owner is admin
  and nobody else has a role, whatever rows exist. `role_for`, `authorize` and `can_see` (the SSE filter)
  build on it, so every service that already calls them is covered.
- `visible_clause`: application auditors get "every project except other people's personal ones" (rows
  without a project keep today's answer); everyone else gets "my memberships, minus other people's personal
  projects, plus my own personal project".
- `writers(db, project_id, board_id)`: the user ids who may write on a board (owner only on a personal one;
  project role replaced by a board override). Used for the assignee rule and the candidate list.
- `who_can_see(db, pairs)`: of (project id, user id) pairs, those whose user is enabled and can see the
  project now; feeds `assignee_access`.
- `projects.annotate_roles` sets `my_role = "admin"` on the owner's personal project.

## Personal project (`services/projects.py`)
- `ensure_personal(db, principal)`: select by `personal_owner_id`; else build "Personal", slug
  `personal-<username>` (`-2`… on a clash), key from the username (`personal_key`: upper-case letters and
  digits, no leading digits, at most 8, `ME` when empty, a number on a clash), one board "Board" with the
  default columns; commit; on a unique-violation race, roll back and read it again.
- `get_project(db, principal, "personal")` → `ensure_personal` (so REST paths, MCP `project` arguments and
  `.tasks-tracker.json` all accept it). `_build` refuses the slug `personal` for normal projects.
- Switched off: `get_project_for_access` refuses personal projects (owner: 422; everyone else: 404, so the
  application admin's TT-026 access does not reach them); `list_members` likewise; `set_board_member` /
  `remove_board_member` refuse; `delete_project` refuses; `update_project` refuses `archived: true`;
  `access_list` and `grant_admin_everywhere` skip personal projects; `people.people` answers 404.
- `reports._owner_may_run` asks `permissions.project_role` instead of reading the membership row, so a
  schedule on a personal project runs as its owner (same answer as before for normal projects).

## Assignee (`services/tasks.py`)
- `TaskCreate.assignee_id` / `TaskUpdate.assignee_id` (null clears). `_check_assignee(db, task_project,
  board_id, user_id)`: the user must be enabled and in `permissions.writers(...)`, else
  `Invalid("this person cannot be assigned here: only editors and admins of the board can")`.
- `update_task` pops `assignee_id`; on a real change it sets `task.assignee_user`, records
  `events.record(db, "task", id, "assigned", principal, {"assignee": username or None})`, links the Claude
  session as for other changes, and publishes `task.updated`. `_summary` reads it ("Assigned to x" / "Unassigned").
  `create_task` records the same row after `created` when an assignee is given.
- `move_task` onto another board does not touch the assignee (D2 covers a later loss of rights).
- `links.annotate` also sets `assignee_access` (via `permissions.who_can_see`), so every task response has it.
- `boards.assignees(db, principal, board_id)` → `GET /api/boards/{board_id}/assignees` (`CandidateOut`).
- `search_tasks(..., assignee_id=None, unassigned=False)`; MCP resolves `"me"`, a username or `"none"`.
- `tasks.resolve_assignee(db, principal, ref)`: `""` → None, `"me"` → caller, username → id; an unknown
  username gets the same `Invalid` as a person who is not allowed.

## My work (`services/my_work.py`, read only)
- `list_my_tasks(db, principal, status="open", project=None, due=None) -> MyWorkOut`: ensures the personal
  project; `Task.project_id` in `visible_clause` AND (`assignee_id = me` OR `project_id = personal`),
  joined to the column for `status`, `due` buckets on `clock.now()`'s UTC date, `project` through
  `get_project`; `links.annotate`; ordered by project name, board position, column position, task position.
- `MyWorkOut`: `personal` (`ProjectOut`), `boards` (`MyBoardOut`: id, slug, name, project id/slug/name/colour,
  `personal`, `can_write` from `permissions.role_for`, `columns`), `tasks` (`TaskOut`).
- REST `GET /api/me/tasks`, `GET /api/me/personal` (router `app/api/me.py`). MCP `list_my_tasks(status,
  project, due)`: the tasks with `project`, `board` and `column` names.

## Frontend
- Types: `Task.assignee_id | assignee | assignee_access`, `Project.personal`, `Filters.assignee`, `MyWork`.
- `lib/filters.ts`: `assignee` in `isEmpty`, `countActive`, URL params and `matches(task, f, defs, me)`
  (`me`, `none` or a username). `FilterBar` gets an "Assignee" select (Anyone, Me, Unassigned, and a
  username already in the URL). `Board.tsx` passes the signed-in username.
- `TaskCard`: initials badge (`aria-label="Assigned to <username>"`). `TaskDialog`: `Assignee` `PickBadge`
  from `useAssignees(boardId)`, "no access" badge when `assignee_access` is false; the dialog's mutations
  also refresh `my-work`.
- `features/me/MyWork.tsx` at `/me`: `useMyWork(status)`; groups (project → board, or `group=due`), filters
  through `FilterBar` and `matches` with URL params (`useSetSearchParam`), `status` select (Open, Done, All),
  cards (`CardBody` in a `BoardContext`) with a column `<select>` when `can_write`, `?task=` opens the
  `TaskDialog` with that board's view (`useBoardView`), "New personal task" (`InlineAdd`) posts to the
  personal project. `features/me/PersonalRedirect.tsx` at `/me/personal` calls `GET /api/me/personal` and
  navigates to `/p/<slug>`.
- `Sidebar.tsx`: projects list skips `personal`; two entries in Workspace ("My work", "Personal") with
  icons. `App.tsx` Home skips the personal project. Settings hides Members and Delete for a personal project.
- `lib/sse.ts`: `my-work` refreshes on task, link, column, board, project and member events.

## Rejected alternatives
- A membership row for the owner: every member list, the Users page and People would show the personal project, and an admin could edit it from Access.
- A separate "personal task" entity: duplicates boards, dialog and MCP tools (the maintainer's decision).
- Filtering personal projects in each service: many places to forget; the rule belongs in `permissions.py` (TT-007: the only place that decides access).
- Assignee by username in REST: the picker has ids; usernames only at the MCP edge.
- Clearing the assignee when access is lost: the maintainer chose to keep it (D2).
- A `POST` to create the personal project: creation is idempotent and invisible; one `GET` that ensures it is simpler for the UI and MCP.
