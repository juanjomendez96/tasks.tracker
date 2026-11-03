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
| Reads | `list_projects`, `get_board`, `list_boards`, `search_tasks`, `get_task`, `list_ideas`, the board resource, `plan_next_steps` | Any role on the project. Application auditors read every project. `list_projects` lists only the projects the person can see. |
| Comments | `add_comment` | Reviewer or above. |
| Content | `create_task`, `update_task`, `move_task`, `add_pull_request`, `link_tasks`, `unlink_tasks`, `add_idea`, `update_idea`, `promote_idea` | Editor or above. A board role on the board replaces the project role there. |
| Project structure | `update_project`, `create_board`, `add_column`, `update_column`, `define_field`, `set_tag_color`, `create_milestone` | Project admin. |
| Projects | `create_project` | Application admin. |
| Claude sessions | `start_session`, `log_session_note`, `link_task_to_session`, `end_session` | Not an application auditor. `start_session` for a project also needs editor on that project. |
| Analytics and roadmap | `get_kpis`, `get_roadmap` | Project admin. |
| Canvas | `list_notes` | Any role on the project. |
| Canvas | `add_note`, `update_note`, `note_to_idea` | Editor or above. |

A project the person cannot see is reported as not found. A tool that the role does not allow fails with
the message the REST API gives for the same request.

Conventions used below:

- Arguments are listed as `name` (type, default). An argument with no default is required.
- `project` and `board` are a slug or an id. When `board` is left out, the project's first board is used.
- `column` is a column name or id, for example `In Progress`.
- Wherever a task is expected, `task_id` accepts a task key such as `TT-001` or a numeric id. The
  exception is `link_task_to_session`, which takes a numeric `task_id` only.
- `session` is a Claude Code session id (the external id; the SessionStart hook tells Claude which) or the internal id.
- Tasks changed through these tools are linked to the caller's most recent open session automatically.
- Enumerated values: `priority` is `low`, `medium`, `high` or `urgent`. `type` in `define_field` is `text`,
  `number`, `select`, `date`, `checkbox` or `url`.
- A domain error (an unknown project, a bad column name, an invalid link) is returned to Claude with its
  message. The tool does not fail with a generic error.

## Projects and boards

| Tool | Arguments | What it does |
|---|---|---|
| `list_projects` | none | List active projects (id, slug, name, description). |
| `get_board` | `project` (str), `board` (str, default first board) | A board with its columns and tasks, the project's boards and its custom field definitions. |
| `create_project` | `name` (str), `description` (str, `""`), `first_admin` (str, username, optional) | Create a project with one board ("Board") and the default columns. Application admins only. `first_admin` becomes the project's first project admin; without it the project has no members until an application admin adds them from the Users page. |
| `update_project` | `project` (str), `name` (str), `description` (str), `color` (str, `#rrggbb`), `priority_colors` (map of priority to colour) | Change a project's name, description, accent colour (#rrggbb) or priority colours. All but `project` are optional. |
| `list_boards` | `project` (str) | List a project's boards in order. |
| `create_board` | `project` (str), `name` (str), `copy_columns_from` (str, board), `color` (str) | Add a board to a project. It gets the default columns, or a copy of another board's. |
| `add_column` | `project` (str), `name` (str), `board` (str), `color` (str), `wip_limit` (int), `is_done` (bool, `false`) | Add a column at the end of a board. |
| `update_column` | `project` (str), `column` (str), `board` (str), `name` (str), `color` (str), `wip_limit` (int), `is_done` (bool) | Rename or restyle a column (found by name or id). Only the values you pass change. |

## Customisation

| Tool | Arguments | What it does |
|---|---|---|
| `define_field` | `project` (str), `label` (str), `type` (see above), `options` (list of str, required for `select`), `show_on_card` (bool, `false`) | Define a custom task field for a project (shared by all its boards). The field key is derived from the label, e.g. "Skill" becomes `skill`. |
| `set_tag_color` | `project` (str), `tag` (str), `color` (str, `#rrggbb`) | Give a tag a colour (#rrggbb) within a project. |

## Tasks

| Tool | Arguments | What it does |
|---|---|---|
| `search_tasks` | `query` (str), `project` (str), `board` (str, needs `project`), `tag` (str), `column` (str, needs `project`), `priority` (see above), `fields` (object, e.g. `{"skill": "fastapi"}`), `limit` (int, `50`) | Search tasks by text, tag, priority or custom field values (exact match). |
| `get_task` | `task_id` (key or id) | One task in full, including its output, its links to other tasks and its comments. |
| `create_task` | `project` (str), `title` (str), `description` (str, `""`), `output` (str, `""`), `pull_requests` (list of str), `board` (str), `column` (str), `priority` (see above, `medium`), `tags` (list of str), `fields` (object), `parent` (key or id), `start_date` (str, `YYYY-MM-DD`), `milestone` (str, a milestone's name or id) | Create a task. `board` defaults to the first board, `column` to its first column. Pass `parent` to create a subtask. `start_date` cannot be after the due date. `milestone` needs project admin. |
| `update_task` | `task_id` (key or id), `title`, `description`, `output`, `pull_requests` (list of str), `priority`, `tags` (list of str), `fields` (object), `start_date` (str, `YYYY-MM-DD`, or `""` to clear), `milestone` (str, a name or id, or `""` to clear) | Update a task. Only values you pass change; tags and pull_requests replace the list. `fields` is merged, and a null value clears that field. Setting or clearing `milestone` needs project admin; the other values need editor. |
| `move_task` | `task_id` (key or id), `column` (str), `board` (str, defaults to the task's board), `position` (`top` or `bottom`, `bottom`) | Move a task to a column (by name or id), optionally on another board of its project. |
| `add_pull_request` | `task_id` (key or id), `url` (str) | Attach a pull request link to a task without touching the ones already there. |

## Links and comments

| Tool | Arguments | What it does |
|---|---|---|
| `link_tasks` | `task_id` (key or id), `other_task_id` (key or id), `kind` (see below) | Link two tasks of the same project. `kind` is how `task_id` relates to `other_task_id`. |
| `unlink_tasks` | `task_id` (key or id), `other_task_id` (key or id), `kind` (see below, optional) | Remove the link(s) between two tasks; pass `kind` to remove only that one. |
| `add_comment` | `task_id` (key or id), `text` (str, markdown) | Comment on a task (markdown). Use it to leave what a session found out or decided on the task it belongs to: the session id or link, the branch, decisions, blockers. |

Link kinds: `relates_to`, `blocks`, `blocked_by`, `causes`, `caused_by`, `duplicates`, `duplicated_by`,
`follows_up`, `followed_up_by`. Linking once is enough, because the other task shows the inverse. See
[data-model.md](data-model.md#links).

## Ideas

| Tool | Arguments | What it does |
|---|---|---|
| `add_idea` | `project` (str), `title` (str), `body` (str, `""`), `problem` (str, `""`), `outcome` (str, `""`), `impact` (int, 1-5), `effort` (int, 1-5), `links` (list of str), `tags` (list of str) | Capture an idea in a project. impact and effort are scores from 1 (low) to 5 (high). |
| `update_idea` | `idea_id` (int), `title`, `body`, `problem`, `outcome`, `impact` (int), `effort` (int), `links` (list of str), `tags` (list of str), `status` (see below) | Edit an idea, e.g. fill in problem and outcome after discussing it. Only passed values change. |
| `list_ideas` | `project` (str), `status` (str), `tag` (str), `sort` (str, `newest`) | List ideas. `status` is `new`, `exploring`, `promoted`, `discarded` or `open` (new and exploring). `sort` is `newest`, `impact`, `effort` or `quick_wins` (high impact for low effort first). |
| `promote_idea` | `idea_id` (int), `board` (str), `column` (str), `titles` (list of str) | Turn an idea into tasks on a board of its project; returns the created tasks. Without `titles` the idea becomes one task carrying its problem, outcome and notes. With `titles` it is split into one task per title. `board` defaults to the first board, `column` to its first. |

Idea statuses: `new`, `exploring`, `promoted`, `discarded`.

## Canvas

The canvas is one per project (see the README). These tools work on its notes. Notes are addressed by id.
`add_note` and `update_note` write the note's text, colour, position and size, and `update_note` also moves a
note in or out of a group. The author of a note made through MCP is `claude`, and the name shown is the owner of
the token. Converting a note to a task is only in the UI.

| Tool | Arguments | What it does |
|---|---|---|
| `list_notes` | `project` (str) | The project's notes, with their ids, text, colour, position, size, group and link to an idea or task. |
| `add_note` | `project` (str), `text` (str, 1 to 500 characters), `color` (str, `yellow`), `group` (int, group id) | Add a note. `color` is `yellow`, `blue`, `green`, `pink` or `grey`. Without a position the note goes below the lowest note on the canvas. `group`, when given, must be a group of the same project. |
| `update_note` | `note` (int), `text` (str), `color` (str), `group` (int, `0` removes the note from its group), `x` (float), `y` (float), `width` (int, 120 to 480), `height` (int, 80 to 400) | Change a note. Only the values you pass change. The position is in canvas units. |
| `note_to_idea` | `note` (int) | Make an idea from the note, with the default title and problem. The note keeps a link to the idea. Returns the idea. |

Canvas tools refuse a project the person cannot see as not found, and a role that is too low as forbidden, as
for every other tool.

## Analytics

| Tool | Arguments | What it does |
|---|---|---|
| `get_kpis` | `project` (str), `board` (str, omitted means all boards), `days` (int, `30`; `7`, `30` or `90` only), `tag` (str), `tz` (str, IANA time zone, `UTC`) | The project's Analytics numbers: throughput, created vs completed, lead and cycle time, work in progress, blocked, overdue and oldest open tasks, Claude's share and the ideas funnel. It returns the same numbers as the Analytics page for the same filters. Project admins only. Read-only: it changes no row and writes no history. |

`get_kpis` differs from the other tools: when `board` is left out, it counts all boards, not the first one.
A bad `days` or `tz`, an unknown project or board, and a caller who is not a project admin all get a tool
error that names the problem.

## Roadmap and milestones

| Tool | Arguments | What it does |
|---|---|---|
| `get_roadmap` | `project` (str), `board` (str, omitted means all boards), `months` (int, `6`; 1 to 24), `tag` (str) | The project's roadmap, the same data as its Roadmap page for the same filters. It returns one lane per board with a bar for each dated task in the window, the blocking links between them (with a `conflict` flag), the unscheduled open tasks, the open ideas (`later`) and the milestones with their done and total counts. The window is `months` long and starts on the first day of last month. Project admins only. Read-only. |
| `create_milestone` | `project` (str), `name` (str, 1 to 120 characters), `date` (str, target date `YYYY-MM-DD`), `description` (str, `""`) | Add a milestone (a release or a deadline) to a project. Project admins only. Put tasks in it with `milestone` on `create_task` or `update_task`. |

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

## Resources and prompts

These are not tools, but Claude can read or run them through MCP:

| Name | Kind | What it does |
|---|---|---|
| `board://{project}` | resource (JSON) | Snapshot of a project's first board (slug or id). |
| `board://{project}/{board}` | resource (JSON) | Snapshot of one board of a project. |
| `plan_next_steps` | prompt, takes `project` | Asks Claude to review a project's board, summarise what is in progress and blocked, and propose the three most valuable next tasks. It asks before it moves or creates anything. |

## Deliberately not in MCP

Deleting projects, boards, columns and fields is only possible in the UI. The project rule is to keep
destructive structure changes out of MCP.
