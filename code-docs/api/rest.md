---
title: "REST API reference"
summary: "Every REST route of the API, generated from the OpenAPI document: method, path, parameters, request body and response, grouped by router."
type: "api"
tags: ["api", "rest", "reference"]
aliases: ["REST API", "openapi"]
related: ["[[mcp-tools]]", "[[architecture]]"]
source: ["backend/app/api", "backend/app/rest_docs.py"]
updated: 2026-11-14
---

# REST API reference

134 operations in 22 groups. Generated from `app.openapi()` by
[`backend/app/rest_docs.py`](../../backend/app/rest_docs.py); do not edit by hand, run `make docs-rest`.
A test fails when this file differs from the code.

Every route needs a signed-in caller (session cookie with `X-CSRF-Token` on writes, or a personal token as
bearer) except the sign-in steps under `/api/auth`. What a caller may do is decided in the services (see
[architecture](../architecture.md#authentication)). A parameter ending in `?` is optional. The same actions
are available to Claude as MCP tools: see [mcp-tools](../mcp-tools.md).

## activity

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/boards/{board_id}/rules/changes` | A board's latest column rule changes, newest first (TT-067). | `board_id` (path), `limit?` |  | 200 `list[ProjectActivityOut]` |
| GET | `/api/projects/{project_id}/activity` | Project Activity | `project_id` (path), `limit?` |  | 200 `list[ProjectActivityOut]` |
| GET | `/api/security-events` | Sign-ins, lockouts, role and token changes. Application admins and auditors only. | `limit?`, `before_id?` |  | 200 `list[SecurityEventOut]` |

## analytics

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/projects/{ref}/analytics` | All KPIs of a project; project admins only. period: 7, 30, 90, 180 or 365 days. | `ref` (path), `period?`, `board?`, `tag?`, `tz?` |  | 200 `KpisOut` |
| GET | `/api/projects/{ref}/analytics/blockers` | Time spent blocked, blocked tasks per week and top blockers; project admins only. | `ref` (path), `period?`, `board?`, `tag?`, `tz?` |  | 200 `BlockersOut` |
| GET | `/api/projects/{ref}/analytics/export.csv` | One drill-down list as CSV (same rows as /analytics/tasks); project admins only. | `ref` (path), `kind`, `week?`, `column?`, `actor?`, `group?`, `days?`, `bucket?`, `milestone?`, `review?`, `target?`, `period?`, `board?`, `tag?`, `tz?` |  | 200 |
| GET | `/api/projects/{ref}/analytics/flow` | The Flow tab; project admins only. review: the id of the review column (else the column named Review). | `ref` (path), `period?`, `board?`, `tag?`, `tz?`, `review?` |  | 200 `FlowOut` |
| GET | `/api/projects/{ref}/analytics/forecast` | When the open tasks of a target are likely done; project admins only. target: open (the default, under the board and tag filters) or milestone:<id>; by: a later date for "how many by". | `ref` (path), `target?`, `by?`, `board?`, `tag?`, `tz?` |  | 200 `ForecastOut` |
| GET | `/api/projects/{ref}/analytics/forecast/milestones` | The 85 % date of every milestone against its target; project admins only. | `ref` (path), `board?`, `tag?`, `tz?` |  | 200 `list[MilestoneForecastOut]` |
| GET | `/api/projects/{ref}/analytics/people` | The People tab: project admins see everyone, other members only themselves (TT-024). | `ref` (path), `period?`, `board?`, `tag?`, `tz?`, `review?` |  | 200 `PeopleOut` |
| GET | `/api/projects/{ref}/analytics/tasks` | The tasks behind one KPI number. week: the Monday of a weekly point; column: for wip; actor (claude or user): for created and activity; group (board:<slug>, tag:<name>, tag: for no tag, priority:<p>): for done_by; days (7 or 14): for due_soon; bucket (1-7, 8-30, 31+): for overdue_age; milestone (id): for milestone; target (open or milestone:<id>): for forecast_remaining and forecast_history. | `ref` (path), `kpi`, `week?`, `column?`, `actor?`, `group?`, `days?`, `bucket?`, `milestone?`, `review?`, `target?`, `person?`, `period?`, `board?`, `tag?`, `tz?` |  | 200 `list[DrillRow]` |

## auth

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| POST | `/api/auth/enrol/confirm` | Enrol Confirm |  | `CodeIn` | 200 `EnrolConfirmOut` |
| POST | `/api/auth/enrol/start` | Enrol Start |  |  | 200 `EnrolStartOut` |
| GET | `/api/auth/me` | Me |  |  | 200 `MeOut` |
| POST | `/api/auth/password` | Change Password |  | `PasswordChange` | 204 |
| POST | `/api/auth/sign-in` | Sign In |  | `SignInIn` | 200 `SignInOut` |
| POST | `/api/auth/sign-out` | Sign Out |  |  | 204 |
| POST | `/api/auth/totp` | Totp Step |  | `CodeIn` | 200 `MeOut` |

## boards

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/boards` | List All Boards |  |  | 200 `list[BoardOut]` |
| PATCH | `/api/boards/{board_id}` | Update Board | `board_id` (path) | `BoardUpdate` | 200 `BoardOut` |
| DELETE | `/api/boards/{board_id}` | Refused while the board has tasks, unless they move (`move_to`) or go (`delete_tasks`). | `board_id` (path), `move_to?`, `delete_tasks?` |  | 204 |
| GET | `/api/boards/{board_id}/assignees` | Who may be assigned on this board: its editors and admins (TT-041). | `board_id` (path) |  | 200 `list[CandidateOut]` |
| POST | `/api/boards/{board_id}/columns` | Add Column | `board_id` (path) | `ColumnCreate` | 201 `ColumnOut` |
| PUT | `/api/boards/{board_id}/columns/order` | Reorder Columns | `board_id` (path) | `OrderIn` | 200 `list[ColumnOut]` |
| PUT | `/api/boards/{board_id}/members/{user_id}` | Give a project member a role of their own on this board (editor, reviewer or auditor). | `board_id` (path), `user_id` (path) | `BoardMemberSet` | 204 |
| DELETE | `/api/boards/{board_id}/members/{user_id}` | Remove Board Member | `board_id` (path), `user_id` (path) |  | 204 |
| PUT | `/api/boards/{board_id}/rules` | Replace the board's column rules (project admins, TT-056). People only: not in MCP (D4). | `board_id` (path) | `BoardRulesIn` | 200 `BoardOut` |
| GET | `/api/boards/{board_id}/views` | List Views | `board_id` (path) |  | 200 `list[ViewOut]` |
| POST | `/api/boards/{board_id}/views` | Create View | `board_id` (path) | `ViewCreate` | 201 `ViewOut` |
| PATCH | `/api/columns/{column_id}` | Update Column | `column_id` (path) | `ColumnUpdate` | 200 `ColumnOut` |
| DELETE | `/api/columns/{column_id}` | Delete Column | `column_id` (path), `move_to?` |  | 204 |
| PATCH | `/api/views/{view_id}` | Update View | `view_id` (path) | `ViewUpdate` | 200 `ViewOut` |
| DELETE | `/api/views/{view_id}` | Delete View | `view_id` (path) |  | 204 |

## canvas

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| PATCH | `/api/note-groups/{group_id}` | Update Group | `group_id` (path) | `NoteGroupPatch` | 200 `NoteGroupOut` |
| DELETE | `/api/note-groups/{group_id}` | Delete Group | `group_id` (path) |  | 204 |
| PATCH | `/api/notes/{note_id}` | Update Note | `note_id` (path) | `NotePatch` | 200 `NoteOut` |
| DELETE | `/api/notes/{note_id}` | Delete Note | `note_id` (path) |  | 204 |
| GET | `/api/notes/{note_id}/comments` | List Note Comments | `note_id` (path) |  | 200 `list[CommentOut]` |
| POST | `/api/notes/{note_id}/comments` | Add Note Comment | `note_id` (path) | `CommentCreate` | 201 `CommentOut` |
| POST | `/api/notes/{note_id}/to-idea` | Note To Idea | `note_id` (path) | `ConvertIdeaIn` | 201 `IdeaOut` |
| POST | `/api/notes/{note_id}/to-task` | Note To Task | `note_id` (path) | `ConvertTaskIn` | 201 `TaskOut` |
| GET | `/api/projects/{ref}/canvas` | Get Canvas | `ref` (path) |  | 200 `CanvasOut` |
| POST | `/api/projects/{ref}/note-groups` | Create Group | `ref` (path) | `NoteGroupCreate` | 201 `NoteGroupOut` |
| POST | `/api/projects/{ref}/notes` | Create Note | `ref` (path) | `NoteCreate` | 201 `NoteOut` |

## comments

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| DELETE | `/api/comments/{comment_id}` | Delete Comment | `comment_id` (path) |  | 204 |
| GET | `/api/tasks/{task_id}/comments` | List Comments | `task_id` (path) |  | 200 `list[CommentOut]` |
| POST | `/api/tasks/{task_id}/comments` | Add Comment | `task_id` (path) | `CommentCreate` | 201 `CommentOut` |
| GET | `/api/tasks/{task_id}/mentionable` | Who can be @mentioned in the task's comments (TT-059): the picker's people. | `task_id` (path) |  | 200 `list[CandidateOut]` |

## customise

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| PATCH | `/api/fields/{field_id}` | Update Field | `field_id` (path) | `FieldUpdate` | 200 `FieldOut` |
| DELETE | `/api/fields/{field_id}` | Delete Field | `field_id` (path) |  | 204 |
| GET | `/api/projects/{project_id}/fields` | List Fields | `project_id` (path) |  | 200 `list[FieldOut]` |
| POST | `/api/projects/{project_id}/fields` | Create Field | `project_id` (path) | `FieldCreate` | 201 `FieldOut` |
| GET | `/api/projects/{project_id}/tags` | List Tags | `project_id` (path) |  | 200 `list[TagOut]` |
| PUT | `/api/projects/{project_id}/tags/{name}` | Set Tag Color | `project_id` (path), `name` (path) | `TagColorIn` | 200 `TagOut` |
| DELETE | `/api/projects/{project_id}/tags/{name}` | Clear Tag Color | `project_id` (path), `name` (path) |  | 204 |

## events

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/events` | Stream Events |  |  | 200 |

## ideas

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/ideas` | status: new \| exploring \| promoted \| discarded \| open (new + exploring). inventor: a username (TT-058). | `project?`, `status?`, `tag?`, `sort?`, `inventor?` |  | 200 `list[IdeaOut]` |
| POST | `/api/ideas` | Create Idea |  | `IdeaCreate` | 201 `IdeaOut` |
| GET | `/api/ideas/counts` | Ideas per status, plus open, all and done, with the list's filters (TT-058). | `project?`, `tag?`, `inventor?` |  | 200 `IdeaCountsOut` |
| GET | `/api/ideas/{idea_id}` | Get Idea | `idea_id` (path) |  | 200 `IdeaDetail` |
| PATCH | `/api/ideas/{idea_id}` | Update Idea | `idea_id` (path) | `IdeaUpdate` | 200 `IdeaOut` |
| DELETE | `/api/ideas/{idea_id}` | Delete Idea | `idea_id` (path) |  | 204 |
| GET | `/api/ideas/{idea_id}/inventors` | Who can be named as the idea's inventor (TT-047): the project's members. | `idea_id` (path) |  | 200 `list[CandidateOut]` |
| POST | `/api/ideas/{idea_id}/promote` | One task, or one per entry in `titles`, on a board of the idea's project. | `idea_id` (path) | `IdeaPromote` | 200 `list[TaskOut]` |

## images

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| POST | `/api/ideas/{idea_id}/images` | An image for the idea (PNG, JPEG, GIF or WebP, at most 10 MB), as the raw request body. | `idea_id` (path) |  | 201 `ImageOut` |
| GET | `/api/images/{image_id}` | The image, for people who can see its task or idea. Its id never changes, so it is the ETag. | `image_id` (path) |  | 200 |
| POST | `/api/tasks/{task_id}/images` | An image for the task (PNG, JPEG, GIF or WebP, at most 10 MB), as the raw request body. | `task_id` (path) |  | 201 `ImageOut` |

## links

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| DELETE | `/api/links/{link_id}` | Remove Link | `link_id` (path) |  | 204 |
| GET | `/api/projects/{project_id}/task-refs` | Title search over a project's tasks, with their board and column (link picker). | `project_id` (path), `q?`, `exclude?` |  | 200 `list[TaskRef]` |
| GET | `/api/tasks/{task_id}/links` | List Links | `task_id` (path) |  | 200 `list[TaskLinkOut]` |
| POST | `/api/tasks/{task_id}/links` | `kind` is how this task relates to `other_id`, e.g. blocked_by or caused_by. | `task_id` (path) | `LinkCreate` | 201 `TaskLinkOut` |

## me

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/me/home` | Home (TT-064): highlights of my open tasks, my projects, recent changes and mentions. | `tz?` |  | 200 `HomeOut` |
| GET | `/api/me/notifications` | My notifications (TT-059), newest first; `before` is an id, for the next page. | `limit?`, `before?` |  | 200 `NotificationsOut` |
| POST | `/api/me/notifications/read` | Read Notifications |  | `NotificationsRead` | 200 `UnreadOut` |
| GET | `/api/me/personal` | The caller's personal project, made on first use (only they can see it). |  |  | 200 `ProjectOut` |
| GET | `/api/me/preferences` | Get Preferences |  |  | 200 `PreferencesOut` |
| PATCH | `/api/me/preferences` | Update Preferences |  | `PreferencesIn` | 200 `PreferencesOut` |
| GET | `/api/me/tasks` | My work: tasks assigned to me where I can see them, and my personal tasks. | `status?`, `project?`, `due?` |  | 200 `MyWorkOut` |

## milestones

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| PATCH | `/api/milestones/{milestone_id}` | Update Milestone | `milestone_id` (path) | `MilestoneUpdate` | 200 `MilestoneOut` |
| DELETE | `/api/milestones/{milestone_id}` | Delete Milestone | `milestone_id` (path) |  | 204 |
| GET | `/api/projects/{ref}/milestones` | List Milestones | `ref` (path) |  | 200 `list[MilestoneOut]` |
| POST | `/api/projects/{ref}/milestones` | Create Milestone | `ref` (path) | `MilestoneIn` | 201 `MilestoneOut` |

## other

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/health` | Health |  |  | 200 `object` |

## projects

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/projects` | List Projects | `archived?` |  | 200 `list[ProjectOut]` |
| POST | `/api/projects` | Create Project |  | `ProjectCreate` | 201 `ProjectOut` |
| GET | `/api/projects/access` | Every project and its number of project admins; application admins only (TT-026). |  |  | 200 `list[ProjectAccessOut]` |
| PATCH | `/api/projects/{project_id}` | Update Project | `project_id` (path) | `ProjectUpdate` | 200 `ProjectOut` |
| DELETE | `/api/projects/{project_id}` | Delete Project | `project_id` (path) |  | 204 |
| POST | `/api/projects/{project_id}/boards` | Create Board | `project_id` (path) | `BoardCreate` | 201 `BoardOut` |
| PUT | `/api/projects/{project_id}/boards/order` | Reorder Boards | `project_id` (path) | `OrderIn` | 200 `list[BoardOut]` |
| GET | `/api/projects/{project_id}/member-candidates` | Member Candidates | `project_id` (path) |  | 200 `list[CandidateOut]` |
| GET | `/api/projects/{project_id}/members` | List Members | `project_id` (path) |  | 200 `list[MemberOut]` |
| POST | `/api/projects/{project_id}/members` | Add Member | `project_id` (path) | `MemberAdd` | 201 `MemberOut` |
| PATCH | `/api/projects/{project_id}/members/{user_id}` | Set Member Role | `project_id` (path), `user_id` (path) | `MemberUpdate` | 204 |
| DELETE | `/api/projects/{project_id}/members/{user_id}` | Remove Member | `project_id` (path), `user_id` (path) |  | 204 |
| GET | `/api/projects/{ref}` | Get Project | `ref` (path) |  | 200 `ProjectOut` |
| GET | `/api/projects/{ref}/boards` | List Boards | `ref` (path) |  | 200 `list[BoardOut]` |
| GET | `/api/projects/{ref}/boards/{board}` | Get Board View | `ref` (path), `board` (path) |  | 200 `BoardViewOut` |

## reports

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/projects/{ref}/reports/runs` | List Runs | `ref` (path), `schedule?` |  | 200 `list[ReportRunOut]` |
| GET | `/api/projects/{ref}/reports/runs/{run_id}` | Get Run | `ref` (path), `run_id` (path) |  | 200 `ReportRunDetail` |
| GET | `/api/projects/{ref}/reports/runs/{run_id}/files/{name}` | Run File | `ref` (path), `run_id` (path), `name` (path) |  | 200 |
| GET | `/api/projects/{ref}/reports/schedules` | List Schedules | `ref` (path) |  | 200 `list[ReportScheduleOut]` |
| POST | `/api/projects/{ref}/reports/schedules` | Create Schedule | `ref` (path) | `ReportScheduleIn` | 201 `ReportScheduleOut` |
| PATCH | `/api/projects/{ref}/reports/schedules/{schedule_id}` | Update Schedule | `ref` (path), `schedule_id` (path) | `ReportScheduleUpdate` | 200 `ReportScheduleOut` |
| DELETE | `/api/projects/{ref}/reports/schedules/{schedule_id}` | Delete Schedule | `ref` (path), `schedule_id` (path) |  | 204 |
| POST | `/api/projects/{ref}/reports/schedules/{schedule_id}/run` | Make a run at once, to try the schedule. | `ref` (path), `schedule_id` (path) |  | 201 `ReportRunOut` |

## roadmap

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/projects/{ref}/roadmap` | The plan of a project; project admins only. The window runs from the earliest to the latest of today, the bars and the milestones; milestone: a milestone id, or "none" for tasks without one. `months` was removed (TT-073) and is ignored, like any unknown query parameter. | `ref` (path), `board?`, `tag?`, `milestone?` |  | 200 `RoadmapOut` |

## search

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/search` | Tasks and ideas the caller can see, by key, title or text; `project` ranks its rows first. | `q?`, `project?`, `limit?` |  | 200 `SearchOut` |

## sessions

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/sessions` | List Sessions | `project?`, `limit?`, `branch?`, `status?`, `since?`, `until?` |  | 200 `list[SessionOut]` |
| POST | `/api/sessions` | Start Session |  | `SessionStart` | 201 `SessionOut` |
| GET | `/api/sessions/{ref}` | Get Session Detail | `ref` (path) |  | 200 `SessionDetail` |
| POST | `/api/sessions/{ref}/activity` | The Claude Code Stop hook: the session is still in use. | `ref` (path) |  | 200 `SessionOut` |
| POST | `/api/sessions/{ref}/end` | End Session | `ref` (path) | `SessionEnd` | 200 `SessionOut` |
| POST | `/api/sessions/{ref}/notes` | Add Note | `ref` (path) | `SessionNote` | 200 `SessionOut` |
| POST | `/api/sessions/{ref}/tasks` | Link Task | `ref` (path) | `SessionLink` | 200 `SessionOut` |

## tasks

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/tasks` | Search Tasks | `project?`, `board?`, `column?`, `tag?`, `q?`, `priority?`, `fields?`, `limit?` |  | 200 `list[TaskOut]` |
| POST | `/api/tasks` | Create Task |  | `TaskCreate` | 201 `TaskOut` |
| GET | `/api/tasks/{task_id}` | Get Task | `task_id` (path) |  | 200 `TaskOut` |
| PATCH | `/api/tasks/{task_id}` | Update Task | `task_id` (path) | `TaskUpdate` | 200 `TaskOut` |
| DELETE | `/api/tasks/{task_id}` | Delete Task | `task_id` (path) |  | 204 |
| GET | `/api/tasks/{task_id}/activity` | Task Activity | `task_id` (path) |  | 200 `list[ActivityOut]` |
| POST | `/api/tasks/{task_id}/move` | Move Task | `task_id` (path) | `TaskMove` | 200 `TaskOut` |
| GET | `/api/tasks/{task_id}/parent` | Task Parent | `task_id` (path) |  | 200 `TaskRef` |
| GET | `/api/tasks/{task_id}/sessions` | The Claude sessions that touched this task (TT-025). | `task_id` (path) |  | 200 `list[TaskSessionOut]` |
| GET | `/api/tasks/{task_id}/subtasks` | Task Subtasks | `task_id` (path) |  | 200 `list[SubtaskOut]` |

## tokens

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/tokens` | List Tokens |  |  | 200 `list[TokenOut]` |
| POST | `/api/tokens` | Create Token |  | `TokenCreate` | 201 `TokenCreated` |
| DELETE | `/api/tokens/{token_id}` | Revoke Token | `token_id` (path) |  | 204 |

## users

| Method | Path | What | Parameters | Body | Response |
|---|---|---|---|---|---|
| GET | `/api/users` | List Users |  |  | 200 `list[UserOut]` |
| POST | `/api/users` | Create User |  | `UserCreate` | 201 `UserOut` |
| PATCH | `/api/users/{user_id}` | Update User | `user_id` (path) | `UserUpdate` | 200 `UserOut` |
| POST | `/api/users/{user_id}/mfa-reset` | Reset Mfa | `user_id` (path) |  | 200 `UserOut` |
| POST | `/api/users/{user_id}/password-reset` | Reset Password | `user_id` (path) | `PasswordReset` | 200 `UserOut` |
| POST | `/api/users/{user_id}/remove` | Take a disabled user out of every project and board; the account row stays. | `user_id` (path) |  | 200 `UserOut` |
