---
title: "MCP tools"
summary: "Every MCP tool Claude can call, with its arguments, grouped by area, plus the connection, roles, resources and prompts, deletes, and what is deliberately not in MCP."
type: "guide"
tags: ["mcp", "claude", "reference"]
aliases: ["mcp-tools", "MCP tools"]
related: ["[[features/connect-claude-code]]", "[[rest]]", "[[architecture]]"]
updated: 2026-11-14
---

# MCP tools

The MCP server is defined in [`backend/app/mcp_server.py`](../backend/app/mcp_server.py) and mounted at
`http://localhost:8000/mcp`. Each tool is a thin wrapper over a service. The connection and the roles are
described in the next section.

## Connection and roles

Claude Code connects with a personal API token, not with a password. Create one on the **Security** page
(`/settings/security`), then export it in the shell that starts Claude Code:

```sh
export TRACKER_API_TOKEN=tt_...
```

The repository's [`.mcp.json`](../.mcp.json) sends it as `Authorization: Bearer ${TRACKER_API_TOKEN}`. A
request without a valid token gets HTTP 401. See [architecture.md](architecture.md#authentication) for how
tokens are stored.

Each tool runs as the owner of the token, with that person's roles on each project (see
[data-model.md](data-model.md#roles)). The history records each change as made by `claude` for that person.
A revoked token stops working at once.

The role each group of tools needs:

| Group | Tools | Role needed |
|---|---|---|
| Reads | `list_projects`, `get_board`, `list_boards`, `get_project_activity`, `list_fields`, `list_tags`, `list_views`, `search_tasks`, `get_task`, `get_task_history`, `list_task_sessions`, `list_ideas`, `get_idea`, the board resource, `plan_next_steps` | Any role on the project. Application auditors read every project except other people's personal projects. `list_projects` and `list_boards` list only the projects the person can see. |
| My work and Home | `get_home`, `list_my_tasks`, `list_notifications` | Anyone signed in: the caller's own work, notifications, numbers, ideas and Claude sessions only (TT-041, TT-059, TT-064, TT-065). `get_home` adds Analytics numbers only to the cards of projects the caller administers. |
| Comments | `add_comment`, `add_note_comment` | Reviewer or above. |
| Content | `create_task`, `update_task`, `delete_task`, `move_task`, `add_pull_request`, `link_tasks`, `unlink_tasks`, `delete_comment`, `add_idea`, `update_idea`, `delete_idea`, `promote_idea`, `create_view`, `update_view`, `delete_view` | Editor or above. A board role on the board replaces the project role there. |
| Project structure | `update_project`, `create_board`, `update_board`, `reorder_boards`, `add_column`, `update_column`, `reorder_columns`, `define_field`, `update_field`, `set_tag_color`, `clear_tag_color`, `create_milestone`, `list_milestones`, `update_milestone`, `delete_milestone` | Project admin. |
| Structure deletes | `delete_board`, `delete_column`, `delete_field` | Project admin, and `confirm=true` on the call (see [Deletes](#deletes)). |
| Projects | `create_project` | Application admin. |
| Claude sessions | `start_session`, `log_session_note`, `link_task_to_session`, `end_session` | Not an application auditor, and only the session's owner. `start_session` for a project also needs editor on that project. |
| Claude sessions (read) | `list_sessions`, `get_session` | Sessions of the projects the person can see, and their own sessions without a project (application admins see those of everyone). |
| Analytics and roadmap | `get_kpis`, `get_flow`, `get_blockers`, `get_forecast`, `get_milestone_forecasts`, `get_kpi_tasks`, `export_analytics_csv`, `get_roadmap` | Project admin; anyone else gets "not found", as if there were no Analytics (TT-036). `get_kpi_tasks` also serves the People lists. |
| People | `get_people` | Project admin; anyone else gets "not found" (TT-036). Not found either when the project turned people metrics off. |
| Scheduled reports | `list_report_schedules`, `create_report_schedule`, `update_report_schedule`, `delete_report_schedule`, `run_report_schedule`, `list_report_runs`, `get_report_run`, `get_report_file` | Project admin. |
| Canvas | `list_notes`, `get_canvas`, `list_note_comments` | Any role on the project. |
| Canvas | `add_note`, `update_note`, `delete_note`, `note_to_idea`, `note_to_task`, `create_note_group`, `update_note_group`, `delete_note_group` | Editor or above. |

A project the person cannot see is reported as not found. A tool that the role does not allow fails with
the message the REST API gives for the same request.

Each person has a **personal project** (TT-041, ADR-0012): `project: "personal"` names the caller's own,
made on first use, where they are project admin. Nobody else can see it, application admins and auditors
included: for them it is not found. It has no members and cannot be deleted.

Conventions used below:

- Arguments are listed as `name` (type, default). An argument with no default is required.
- `project` and `board` are a slug or an id. When `board` is left out, the project's first board is used.
- `column` is a column name or id, for example `In Progress`.
- Wherever a task is expected, `task_id` accepts a task key such as `TT-001` or a numeric id. The
  exception is `link_task_to_session`, which takes a numeric `task_id` only.
- `field` is a custom field's key (for example `skill`) or its id. Comments, ideas, milestones, saved
  views, notes, note groups, report schedules and runs are addressed by their numeric id.
- An argument that can be cleared (`start_date`, `due_date`, `parent`, `milestone`, `assignee` on
  `update_task`; `inventor` on `update_idea`) takes `""` to clear it; leaving it out keeps the value.
- `assignee` is a username or `"me"`. Only someone who may edit on the task's board (editor or admin there,
  the owner on a personal project) can be assigned; anyone else, or an unknown username, gets the same
  refusal.
- `inventor` (TT-047) is a username or `"me"`: who came up with an idea. Only a member of the idea's project
  (any role; the owner on a personal project) can be named; anyone else, or an unknown username, gets the
  same refusal. `add_idea` without it names the caller.
- A tool that deletes something returns `{"deleted": <id, slug, name or key>}`.
- `session` is a Claude Code session id (the external id; the SessionStart hook tells Claude which) or the internal id.
- Tasks changed through these tools are linked to the caller's most recent open session automatically.
- Enumerated values: `priority` is `low`, `medium`, `high` or `urgent`. `type` in `define_field` is `text`,
  `number`, `select`, `date`, `checkbox` or `url`.
- A domain error (an unknown project, a bad column name, an invalid link) is returned to Claude with its
  message. The tool does not fail with a generic error.

## Projects and boards

| Tool | Arguments | What it does |
|---|---|---|
| `list_projects` | `archived` (bool, `false`) | List active projects (id, slug, name, description); `archived=true` adds the archived ones. |
| `get_board` | `project` (str), `board` (str, default first board) | A board with its columns and tasks, the project's boards and its custom field definitions. `board.rules` holds the board's column rules (TT-056: rule id → columns and value); each task's `refused` maps the column ids it may not enter now, for you, to the reasons. |
| `create_project` | `name` (str), `description` (str, `""`), `first_admin` (str, username, optional) | Create a project with one board ("Board") and the default columns. Application admins only. `first_admin` becomes the project's first project admin; without it the project has no members until an application admin adds them from the Users page. |
| `update_project` | `project` (str), `name` (str), `description` (str), `color` (str, `#rrggbb`), `priority_colors` (map of priority to colour), `key` (str, e.g. `TT`), `icon` (str), `archived` (bool), `people_metrics` (bool) | Change a project's name, description, accent colour, priority colours, task key prefix (renames every task key), icon, archived state or whether the People tab is on. All but `project` are optional; settings left out keep their values. |
| `get_project_activity` | `project` (str), `limit` (int, `100`) | The project's latest activity, newest first, as readable sentences with who did it. |
| `list_boards` | `project` (str, optional) | List a project's boards in order. Without `project`, the boards of every project the person can see. |
| `create_board` | `project` (str), `name` (str), `copy_columns_from` (str, board), `color` (str) | Add a board to a project. It gets the default columns, or a copy of another board's. |
| `update_board` | `project` (str), `board` (str), `name` (str), `color` (str) | Rename or recolour a board. Only the values you pass change. |
| `reorder_boards` | `project` (str), `boards` (list of board slugs or ids) | Put the project's boards in this order. The list must name every board once. |
| `delete_board` | `project` (str), `board` (str), `confirm` (bool, `false`), `move_to` (str, board), `delete_tasks` (bool, `false`) | Delete a board. See [Deletes](#deletes). |
| `add_column` | `project` (str), `name` (str), `board` (str), `color` (str), `wip_limit` (int), `is_done` (bool, `false`) | Add a column at the end of a board. |
| `update_column` | `project` (str), `column` (str), `board` (str), `name` (str), `color` (str), `wip_limit` (int), `is_done` (bool) | Rename or restyle a column (found by name or id). Only the values you pass change. |
| `reorder_columns` | `project` (str), `columns` (list of column names or ids), `board` (str) | Put the board's columns in this order. The list must name every column once. |
| `delete_column` | `project` (str), `column` (str), `confirm` (bool, `false`), `board` (str), `move_to` (str, column of the same board) | Delete a column. See [Deletes](#deletes). |

## Saved views

| Tool | Arguments | What it does |
|---|---|---|
| `list_views` | `project` (str), `board` (str) | A board's saved views (the filter tabs above the board). |
| `create_view` | `project` (str), `name` (str), `filters` (object, `{}`), `board` (str) | Save a filter view. `filters` is the object the UI stores, e.g. `{"q": "login", "tags": ["api"]}`. |
| `update_view` | `view_id` (int), `name` (str), `filters` (object) | Rename a view or replace its filters. |
| `delete_view` | `view_id` (int) | Delete a view. Tasks do not change. |

## Customisation

| Tool | Arguments | What it does |
|---|---|---|
| `define_field` | `project` (str), `label` (str), `type` (see above), `options` (list of str, required for `select`), `show_on_card` (bool, `false`), `applies_to` (`tasks`, `ideas` or `both`, `tasks`) | Define a custom field for a project (shared by all its boards). The field key is derived from the label, e.g. "Skill" becomes `skill`. `applies_to` says whether tasks, ideas or both carry it. |
| `list_fields` | `project` (str) | The project's custom field definitions, each with `applies_to`. |
| `update_field` | `project` (str), `field` (key or id), `label` (str), `options` (list of str, replaces the list), `show_on_card` (bool), `position` (float), `applies_to` (`tasks`, `ideas` or `both`) | Change a field. Only the values you pass change; the key stays. Narrowing `applies_to` removes the field's values from the tasks or ideas it no longer covers. |
| `delete_field` | `project` (str), `field` (key or id), `confirm` (bool, `false`) | Delete a field and its values on every task and idea. See [Deletes](#deletes). |
| `list_tags` | `project` (str) | The project's tags with their colour (or null) and how many tasks use each. |
| `set_tag_color` | `project` (str), `tag` (str), `color` (str, `#rrggbb`) | Give a tag a colour (#rrggbb) within a project. |
| `clear_tag_color` | `project` (str), `tag` (str) | Remove a tag's colour. Tasks keep the tag. |

## Tasks

| Tool | Arguments | What it does |
|---|---|---|
| `search_tasks` | `query` (str), `project` (str), `board` (str, needs `project`), `tag` (str), `column` (str, needs `project`), `priority` (see above), `fields` (object, e.g. `{"skill": "fastapi"}`), `assignee` (str: a username, `"me"` or `"none"`), `limit` (int, `50`) | Search tasks by text, tag, priority, assignee or custom field values (exact match). |
| `get_task` | `task_id` (key or id) | One task in full, including its output, its links to other tasks, its comments and its `images` (absolute URLs, type, size, width, height; TT-071). Fetch an image with the same token as a bearer. |
| `create_task` | `project` (str), `title` (str), `description` (str, `""`), `output` (str, `""`), `pull_requests` (list of str), `board` (str), `column` (str), `priority` (see above, `medium`), `tags` (list of str), `fields` (object), `parent` (key or id), `start_date` (str, `YYYY-MM-DD`), `due_date` (str, `YYYY-MM-DD`), `milestone` (str, a milestone's name or id), `assignee` (str, a username or `"me"`) | Create a task. `board` defaults to the first board, `column` to its first column. Pass `parent` to create a subtask. `start_date` cannot be after `due_date`. `milestone` needs project admin. |
| `update_task` | `task_id` (key or id), `title`, `description`, `output`, `pull_requests` (list of str), `priority`, `tags` (list of str), `fields` (object), `start_date` and `due_date` (str, `YYYY-MM-DD`, or `""` to clear), `parent` (key or id, or `""` to make it a normal task), `milestone` (str, a name or id, or `""` to clear), `assignee` (str, a username or `"me"`, or `""` to unassign) | Update a task. Only values you pass change; tags and pull_requests replace the list. `fields` is merged, and a null value clears that field. Setting or clearing `milestone` needs project admin; the other values need editor. |
| `delete_task` | `task_id` (key or id) | Delete a task. Its subtasks stay, as normal tasks. There is no undo. |
| `get_task_history` | `task_id` (key or id) | The task's history, newest first, as the task dialog shows it. |
| `list_task_sessions` | `task_id` (key or id) | The Claude sessions that created, worked on or completed the task. |
| `move_task` | `task_id` (key or id), `column` (str), `board` (str, defaults to the task's board), `position` (`top` or `bottom`, `bottom`) | Move a task to a column (by name or id), optionally on another board of its project. A move that breaks a column rule is refused with every reason (TT-056); `create_task` into a ruled column too. |
| `add_pull_request` | `task_id` (key or id), `url` (str) | Attach a pull request link to a task without touching the ones already there. |
| `get_home` | `tz` (time zone, `UTC`) | Home (TT-064): `highlights` (the caller's open tasks overdue, due today, due in the next 7 days on the `tz` day, in progress, blocked, blocking; each with key, title, due date, project and board slugs), `projects` (one card per project the caller is a member of: role, open tasks, open tasks assigned to them, `last_seen` and `changed` since their last visit in the app, and `kpis` with throughput, overdue and WIP for project admins only), `changes` (the 10 latest changes by others to tasks assigned to or created by the caller) `mentions` (the 5 latest), `numbers` (TT-065, the caller's own only: `weeks`, this week and the 4 before on `tz`, each with the tasks assigned to them first done that week; `lead` with Analytics' median and p85 lead time over 30 days and its sample; `ideas` they invented that were turned into tasks in 30 days, with `task_count` and `tasks_done`) and `ideas_and_claude` (their 5 newest open ideas and `open_ideas`, the total; their own open Claude sessions, at most 5, with project, branch, start and open agents). Read only: it records no visit. |
| `list_my_tasks` | `status` (`open`, `done` or `all`, `open`), `project` (str, or `"personal"`), `due` (`overdue`, `week`, `later` or `none`) | My work: every task assigned to the caller on a project they can see now, plus the tasks of their personal project. Each task adds its `project` (slug), `board` and `column`. `week` is today to 7 days ahead. |
| `list_notifications` | `unread_only` (bool, `false`), `limit` (int, 20, at most 100) | The caller's own notifications, newest first (TT-059): who mentioned them, on which task (`task` with key, title, project and board slugs) and when, each with `unread`; `unread` at the top counts all of them. A task the caller can no longer see has `task` empty and `access` false. Read only: marking read stays in the app. |

## Links and comments

| Tool | Arguments | What it does |
|---|---|---|
| `link_tasks` | `task_id` (key or id), `other_task_id` (key or id), `kind` (see below) | Link two tasks of the same project. `kind` is how `task_id` relates to `other_task_id`. |
| `unlink_tasks` | `task_id` (key or id), `other_task_id` (key or id), `kind` (see below, optional) | Remove the link(s) between two tasks; pass `kind` to remove only that one. |
| `add_comment` | `task_id` (key or id), `text` (str, markdown) | Comment on a task (markdown). Use it to leave what a session found out or decided on the task it belongs to: the session id or link, the branch, decisions, blockers. Each `@username` of someone who can read the project notifies them (TT-059); other names stay plain text, and the token's owner is never notified. |
| `delete_comment` | `comment_id` (int) | Delete a comment of a task or of a canvas note. |

Link kinds: `relates_to`, `blocks`, `blocked_by`, `causes`, `caused_by`, `duplicates`, `duplicated_by`,
`follows_up`, `followed_up_by`. Linking once is enough, because the other task shows the inverse. See
[data-model.md](data-model.md#links).

## Ideas

| Tool | Arguments | What it does |
|---|---|---|
| `add_idea` | `project` (str), `title` (str), `body` (str, `""`), `problem` (str, `""`), `outcome` (str, `""`), `impact` (int, 1-5), `effort` (int, 1-5), `links` (list of str), `tags` (list of str), `inventor` (str, a username or `"me"`, or `""` for nobody; default the caller), `fields` (object of custom field values by key, for fields that apply to ideas) | Capture an idea in a project. impact and effort are scores from 1 (low) to 5 (high). The idea returned includes `inventor` and `fields`. |
| `update_idea` | `idea_id` (int), `title`, `body`, `problem`, `outcome`, `impact` (int), `effort` (int), `links` (list of str), `tags` (list of str), `status` (see below), `inventor` (str, a username or `"me"`, or `""` to clear), `fields` (object, merged; a null value clears that key) | Edit an idea, e.g. fill in problem and outcome after discussing it. Only passed values change. A change of inventor is an `inventor_changed` activity row; a change of field values is an `updated` row naming the keys. |
| `get_idea` | `idea_id` (int) | One idea in full, with the tasks it was promoted to (their board and column) and its `images` (as `get_task`). |
| `delete_idea` | `idea_id` (int) | Delete an idea. Tasks promoted from it stay. |
| `list_ideas` | `project` (str), `status` (str), `tag` (str), `sort` (str, `newest`), `inventor` (str, a username) | List ideas. `status` is `new`, `exploring`, `promoted`, `discarded` or `open` (new and exploring). `sort` is `newest`, `impact`, `effort` or `quick_wins` (high impact for low effort first). Each idea carries its `tasks` (key, title, board, column, `done`) and `tasks_done` (TT-058): a promoted idea whose tasks are all done is finished. |
| `promote_idea` | `idea_id` (int), `board` (str), `column` (str), `titles` (list of str) | Turn an idea into tasks on a board of its project; returns the created tasks. Without `titles` the idea becomes one task carrying its problem, outcome and notes. With `titles` it is split into one task per title. `board` defaults to the first board, `column` to its first. |

Idea statuses: `new`, `exploring`, `promoted`, `discarded`.

## Canvas

The canvas is one per project (see the README). Notes and groups are addressed by id.
`add_note` and `update_note` write the note's text, colour, position and size, and `update_note` also moves a
note in or out of a group. The author of a note or note comment made through MCP is `claude`, and the name shown
is the owner of the token.

| Tool | Arguments | What it does |
|---|---|---|
| `list_notes` | `project` (str) | The project's notes, with their ids, text, colour, position, size, group and link to an idea or task. |
| `add_note` | `project` (str), `text` (str, 1 to 500 characters), `color` (str, `yellow`), `group` (int, group id) | Add a note. `color` is `yellow`, `blue`, `green`, `pink` or `grey`. Without a position the note goes below the lowest note on the canvas. `group`, when given, must be a group of the same project. |
| `update_note` | `note` (int), `text` (str), `color` (str), `group` (int, `0` removes the note from its group), `x` (float), `y` (float), `width` (int, 120 to 480), `height` (int, 80 to 400) | Change a note. Only the values you pass change. The position is in canvas units. |
| `note_to_idea` | `note` (int) | Make an idea from the note, with the default title and problem. The note keeps a link to the idea. Returns the idea. |
| `get_canvas` | `project` (str) | The whole canvas: `notes` (as `list_notes`) and `groups` (id, title, colour, position, size). |
| `delete_note` | `note` (int) | Delete a note and its comments. |
| `note_to_task` | `note` (int), `board` (str), `column` (str, first column), `title` (str, the note's first line) | Make a task from the note on a board of its project. The note keeps a link to the task. Returns the task. |
| `create_note_group` | `project` (str), `title` (str, `""`), `color` (str, `grey`), `x`, `y` (float, `0`), `width` (int, `360`), `height` (int, `280`) | Add a group to the canvas. |
| `update_note_group` | `group` (int), `title`, `color`, `x`, `y`, `width`, `height` | Change a group. Only the values you pass change; moving it moves its notes too. |
| `delete_note_group` | `group` (int) | Delete a group. Its notes stay, without a group. |
| `list_note_comments` | `note` (int) | The note's comments, oldest first. |
| `add_note_comment` | `note` (int), `text` (str, markdown) | Comment on a note. |

Canvas tools refuse a project the person cannot see as not found, and a role that is too low as forbidden, as
for every other tool.

## Analytics

| Tool | Arguments | What it does |
|---|---|---|
| `get_kpis` | `project` (str), `board` (str, omitted means all boards), `days` (int, `30`; `7`, `30` or `90` only), `tag` (str), `tz` (str, IANA time zone, `UTC`) | The project's Analytics numbers: throughput, created vs completed, lead and cycle time, work in progress, blocked, overdue and oldest open tasks, Claude's share and the ideas funnel. It returns the same numbers as the Analytics page for the same filters. Project admins only. Read-only: it changes no row and writes no history. |

| `get_flow` | `project`, `period` (int, `30`), `board`, `tag`, `tz` (`UTC`), `review` (int, column id) | The Flow tab: time per column, flow efficiency and tasks sent back. |
| `get_blockers` | `project`, `period`, `board`, `tag`, `tz` | The Blockers tab: time blocked, blocked tasks per week, top blockers. |
| `get_forecast` | `project`, `target` (`open` or `milestone:<id>`), `by` (`YYYY-MM-DD`), `board`, `tag`, `tz` | When the target's open tasks are likely done (Monte Carlo over 42 days of throughput). |
| `get_milestone_forecasts` | `project`, `board`, `tag`, `tz` | The 85 % date of every milestone against its target date. |
| `get_people` | `project`, `period`, `board`, `tag`, `tz`, `review` | The People tab, project admins only: every member, Claude last. |
| `get_kpi_tasks` | `project`, `kpi` (str), `period`, `board`, `tag`, `tz`, `week`, `column`, `actor`, `group`, `days`, `bucket`, `milestone`, `review`, `target`, `person` | The tasks behind one number (the page's drill-down), with the same parameters as `GET /analytics/tasks`. |
| `export_analytics_csv` | `project`, `kind` (str), and the drill parameters of `get_kpi_tasks` except `person` | One list as CSV text: `{"file_name", "csv"}`, the same file as the page's export. Each call is an `analytics.exported` security event, as a download is. |

`get_kpis` differs from the other tools: when `board` is left out, it counts all boards, not the first one.
The newer analytics tools take `period` (as the REST API) where `get_kpis` takes `days`.
A bad `days` or `tz`, an unknown project or board, and a caller who is not a project admin all get a tool
error that names the problem.

## Roadmap and milestones

| Tool | Arguments | What it does |
|---|---|---|
| `get_roadmap` | `project` (str), `board` (str, omitted means all boards), `tag` (str), `milestone` (str: a milestone id, or `none` for tasks without one) | The project's roadmap, the same data as its Roadmap page for the same filters. It returns one lane per board with a bar for each dated task, however old or far ahead, the blocking links between them (with a `conflict` flag), the unscheduled open tasks, the open ideas (`later`) and the milestones with their done and total counts. The `window` runs from the earliest to the latest of today, the bars and the milestones. `months` was removed (TT-073): passing it is an error. Project admins only. Read-only. |
| `create_milestone` | `project` (str), `name` (str, 1 to 120 characters), `date` (str, target date `YYYY-MM-DD`), `description` (str, `""`) | Add a milestone (a release or a deadline) to a project. Project admins only. Put tasks in it with `milestone` on `create_task` or `update_task`. |
| `list_milestones` | `project` (str) | The project's milestones. Project admins only. |
| `update_milestone` | `milestone_id` (int), `name`, `date` (`YYYY-MM-DD`), `description` | Change a milestone. Only the values you pass change. Project admins only. |
| `delete_milestone` | `milestone_id` (int) | Delete a milestone. Its tasks stay, without a milestone. Project admins only. |

## Scheduled reports

All project admin only. A webhook URL is never shown in full (scheme and host only), and it can only be set
by a person in the UI: these tools cannot set or change one, only remove it.

| Tool | Arguments | What it does |
|---|---|---|
| `list_report_schedules` | `project` (str) | The project's report schedules. |
| `create_report_schedule` | `project`, `name`, `frequency` (`weekly` or `monthly`), `hour` (0-23), `timezone` (IANA), `tab` (`overview`, `dates`, `flow`, `blockers` or `people`), `weekday` (1-7, weekly), `day_of_month` (1-28, monthly), `filters` (`{"period", "board", "tag"}`), `retention` (int, `12`), `active` (bool, `true`) | Schedule a report of an Analytics tab. Runs act as you. |
| `update_report_schedule` | `project`, `schedule` (int), the same values (optional; `filters` replaces the object), `remove_webhook` (bool, `false`) | Change a schedule; `remove_webhook=true` stops sending runs to its webhook. |
| `delete_report_schedule` | `project`, `schedule` (int) | Delete a schedule and its runs. |
| `run_report_schedule` | `project`, `schedule` (int) | Make one run now, to try the schedule. It counts like any other run. |
| `list_report_runs` | `project`, `schedule` (int, optional) | The runs, newest first. |
| `get_report_run` | `project`, `run` (int) | One run with its snapshot (the tab's numbers) and file names. |
| `get_report_file` | `project`, `run` (int), `name` (str) | The CSV text of one file of a run: `{"name", "csv"}`. |

A `milestone` argument must match exactly one milestone of the project by name, or be its id. A name that
matches none or several is a tool error. `get_roadmap` and `create_milestone` refuse anyone who is not a
project admin.

## Claude sessions

| Tool | Arguments | What it does |
|---|---|---|
| `start_session` | `external_session_id` (str), `project` (str), `title` (str, `""`), `cwd` (str), `git_branch` (str), `model` (str), `web_session_id` (str) | Register (or resume) the current Claude session. Idempotent on `external_session_id`. Use the Claude Code session id the SessionStart hook gives you; the hook usually registers the session already. Only the session's owner may change it. |
| `log_session_note` | `session` (str), `text` (str, markdown) | Append a timestamped markdown note (decision, finding, blocker) to a session. |
| `link_task_to_session` | `session` (str), `task_id` (int), `relation` (`created`, `worked_on` or `completed`, default `worked_on`) | Link a task to a session as created, worked on, or completed. |
| `end_session` | `session` (str), `summary` (str, `""`) | Close a session with a markdown summary of what was done and what is left. |
| `list_sessions` | `project` (str), `limit` (int, `50`), `branch` (str), `status` (`open`, `ended` or `not_closed`), `since`, `until` (`YYYY-MM-DD`, inclusive) | The sessions the person may read, newest first. |
| `get_session` | `session` (str) | One session with its notes, summary and linked tasks. |

## Resources and prompts

These are not tools, but Claude can read or run them through MCP:

| Name | Kind | What it does |
|---|---|---|
| `board://{project}` | resource (JSON) | Snapshot of a project's first board (slug or id). |
| `board://{project}/{board}` | resource (JSON) | Snapshot of one board of a project. |
| `plan_next_steps` | prompt, takes `project` | Asks Claude to review a project's board, summarise what is in progress and blocked, and propose the three most valuable next tasks. It asks before it moves or creates anything. |

## Deletes

Structure deletes (`delete_board`, `delete_column`, `delete_field`) need `confirm=true`; without it they are
refused and nothing changes. They keep the REST safeguards: a board or column with tasks is refused unless the
tasks move (`move_to`) or, for a board only, are deleted with it (`delete_tasks=true`, never with `move_to`);
the only board of a project cannot be deleted. Deleting a field also deletes its values on every task. Content
deletes (`delete_task`, `delete_comment`, `delete_idea`, `delete_note`, `delete_note_group`, `delete_view`,
`delete_milestone`) follow the REST rules with no extra argument.

## Deliberately not in MCP

- Deleting a project: only in the UI (TT-030, D1).
- Security and users: sign-in, passwords, MFA, personal tokens, users, security events.
- Project and board members and access (they count as security).
- The live event stream, and the Stop hook's keep-alive (`POST /sessions/{ref}/activity`).
- Changing column rules (`PUT /boards/{id}/rules`): people set them in the UI; Claude reads them in
  `get_board` and follows them like a person, with no override (TT-056, D4).
- Uploading images (`POST /tasks/{id}/images`, `POST /ideas/{id}/images`): people add them in the UI;
  Claude reads their URLs in `get_task` and `get_idea` (TT-071, D3). `GET /images/{id}` is the file itself.

`backend/tests/test_mcp_coverage.py` maps every other REST route to its tool, and fails when a new route
has neither a tool nor a reason here.
