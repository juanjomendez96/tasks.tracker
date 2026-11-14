---
title: "Requirements: TT-030"
summary: "Requirements of TT-030: createtask takes a due date; updatetask sets or clears the due date; updatetask sets or clears the parent and 56 more."
type: "spec"
status: "done"
tags: ["spec", "tt-030"]
aliases: ["TT-030"]
related: []
updated: 2026-11-04
---

# Requirements: TT-030

_EARS wording. Status: draft for gate G2. Total: 59 requirements (slice 1: 12, slice 2: 15, slice 3: 8,
slice 4: 15, slice 5: 5, cross-cutting: 4). Written to the G1 recommendations (D1 = c, D4 = a, D5 = b);
another choice at G1 changes the rows named in each decision._

Common to every tool requirement below (not repeated in each):
- The tool calls the service named in design.md, so it has exactly the REST route's access rules.
- **Acceptance:** one MCP test through `mcp_helpers.call` with the REQ id shows the success case, and one
  shows a refusal (a role that may not, or a project the person cannot see) arriving as a `ToolError` with
  the service's message. "Refused for X" below names that case.

## Slice 1: tasks, comments, ideas, milestones

### REQ-TT-030-01: create_task takes a due date
- **Statement:** The `create_task` tool shall accept `due_date` (YYYY-MM-DD) and store it on the new task.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** the task has the due date; a `start_date` after `due_date` is refused with the service's message.

### REQ-TT-030-02: update_task sets or clears the due date
- **Statement:** WHEN `update_task` gets `due_date`, the tool shall set it, or clear it when the value is `""`; WHEN `due_date` is not passed, the due date shall stay as it was.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** set, clear with `""`, unchanged when absent; a due date before the start date is refused.

### REQ-TT-030-03: update_task sets or clears the parent
- **Statement:** WHEN `update_task` gets `parent` (a task key or id), the tool shall make the task a subtask of it, or a normal task when the value is `""`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** parent set and cleared; a parent that already is a subtask is refused (one level only).

### REQ-TT-030-04: delete_task
- **Statement:** The `delete_task` tool shall delete one task (key or id) with the REST rules: its subtasks stay as normal tasks and the delete is recorded.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the task is gone and its subtask has no parent; refused for a reviewer.

### REQ-TT-030-05: get_task_history
- **Statement:** The `get_task_history` tool shall return a task's history as the same sentences as `GET /tasks/{id}/activity`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a change made before appears with its summary and actor; refused for a person who cannot see the project (not found).

### REQ-TT-030-06: list_task_sessions
- **Statement:** The `list_task_sessions` tool shall return the Claude sessions that touched a task, as `GET /tasks/{id}/sessions`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a session linked to the task is listed; refused (not found) for a person who cannot see the project.

### REQ-TT-030-07: delete_comment
- **Statement:** The `delete_comment` tool shall delete one comment of a task or a canvas note with the REST rules.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the comment is gone from `get_task`; refused for a reviewer.

### REQ-TT-030-08: get_idea
- **Statement:** The `get_idea` tool shall return one idea with the tasks it was promoted to, as `GET /ideas/{id}`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a promoted idea lists its task keys; refused (not found) outside the person's projects.

### REQ-TT-030-09: delete_idea
- **Statement:** The `delete_idea` tool shall delete one idea with the REST rules.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the idea is gone; refused for a reviewer.

### REQ-TT-030-10: list_milestones
- **Statement:** The `list_milestones` tool shall return a project's milestones as `GET /projects/{ref}/milestones`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a created milestone is listed; refused for a non-admin.

### REQ-TT-030-11: update_milestone
- **Statement:** The `update_milestone` tool shall change a milestone's name, date or description; only passed values change.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the new date is stored, the name kept; refused for a non-admin.

### REQ-TT-030-12: delete_milestone
- **Statement:** The `delete_milestone` tool shall delete a milestone and keep its tasks (without a milestone).
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the task survives with no milestone; refused for a non-admin.

## Slice 2: projects, boards, columns, fields, views, tags

### REQ-TT-030-13: list_projects lists archived projects on request
- **Statement:** WHEN `list_projects` gets `archived=true`, the tool shall include archived projects, as `GET /projects?archived=true`.
- **Type:** interface  **Source:** scope.md gap table (c)
- **Acceptance criteria:** an archived project appears only with the flag; a project the person cannot see never appears.

### REQ-TT-030-14: update_project takes key, icon, archived and people_metrics
- **Statement:** The `update_project` tool shall also accept `key`, `icon`, `archived` and `people_metrics`, and changing one setting shall keep the others.
- **Type:** interface  **Source:** scope.md gap table (c)
- **Acceptance criteria:** a new key renames the task keys; `people_metrics=false` keeps the priority colours; refused for a non-admin.

### REQ-TT-030-15: get_project_activity
- **Statement:** The `get_project_activity` tool shall return a project's latest activity (`limit`, default 100), as `GET /projects/{id}/activity`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a task created before is listed with its summary; refused (not found) for a stranger.

### REQ-TT-030-16: list_boards without a project
- **Statement:** WHEN `list_boards` gets no `project`, the tool shall return the boards of every project the person can see, as `GET /boards`.
- **Type:** interface  **Source:** scope.md gap table (c)
- **Acceptance criteria:** boards of two visible projects are listed; a board of a hidden project is not.

### REQ-TT-030-17: update_board
- **Statement:** The `update_board` tool shall rename or recolour a board; only passed values change.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the new name is stored; refused for a non-admin.

### REQ-TT-030-18: reorder_boards
- **Statement:** The `reorder_boards` tool shall set the order of a project's boards from a list of every board's slug or id.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** `list_boards` returns the new order; a list missing a board is refused; refused for a non-admin.

### REQ-TT-030-19: reorder_columns
- **Statement:** The `reorder_columns` tool shall set the order of a board's columns from a list of every column's name or id.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** `get_board` shows the new order; a list missing a column is refused; refused for a non-admin.

### REQ-TT-030-20: list_fields
- **Statement:** The `list_fields` tool shall return a project's custom field definitions, as `GET /projects/{id}/fields`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a defined field is listed; refused (not found) for a stranger.

### REQ-TT-030-21: update_field
- **Statement:** The `update_field` tool shall change a field's label, options, show-on-card flag or position (field found by key or id); only passed values change.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** a new option is stored; refused for a non-admin.

### REQ-TT-030-22: list_views
- **Statement:** The `list_views` tool shall return a board's saved views, as `GET /boards/{id}/views`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a created view is listed; refused (not found) for a stranger.

### REQ-TT-030-23: create_view
- **Statement:** The `create_view` tool shall save a named filter view on a board with the same `filters` object as the UI.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the view is stored with its filters; refused for a role REST refuses.

### REQ-TT-030-24: update_view
- **Statement:** The `update_view` tool shall rename a view or replace its filters; only passed values change.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the new name is stored; refused for a role REST refuses.

### REQ-TT-030-25: delete_view
- **Statement:** The `delete_view` tool shall delete a saved view.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the view is gone, the board's tasks unchanged; refused for a role REST refuses.

### REQ-TT-030-26: list_tags
- **Statement:** The `list_tags` tool shall return a project's tags with their colours and use counts, as `GET /projects/{id}/tags`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a tag used on a task is listed; refused (not found) for a stranger.

### REQ-TT-030-27: clear_tag_color
- **Statement:** The `clear_tag_color` tool shall remove a tag's colour in a project, leaving the tag on its tasks.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the tag has no colour, the task still has the tag; refused for a non-admin.

## Slice 3: canvas

### REQ-TT-030-28: get_canvas
- **Statement:** The `get_canvas` tool shall return a project's canvas with its notes and groups, as `GET /projects/{ref}/canvas`.
- **Type:** interface  **Source:** scope.md gap table, D8
- **Acceptance criteria:** a group and its note are both returned; refused (not found) for a stranger.

### REQ-TT-030-29: delete_note
- **Statement:** The `delete_note` tool shall delete a canvas note with the REST rules.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the note is gone; refused for a reviewer.

### REQ-TT-030-30: create_note_group
- **Statement:** The `create_note_group` tool shall add a group (title, colour, position, size) to a project's canvas.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the group is in `get_canvas`; refused for a reviewer.

### REQ-TT-030-31: update_note_group
- **Statement:** The `update_note_group` tool shall change a group's title, colour, position or size; a move shall shift its notes as in the UI.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** moving a group moves its note by the same amount; refused for a reviewer.

### REQ-TT-030-32: delete_note_group
- **Statement:** The `delete_note_group` tool shall delete a group with the REST rules for its notes.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the group is gone and its notes behave as after a REST delete; refused for a reviewer.

### REQ-TT-030-33: note_to_task
- **Statement:** The `note_to_task` tool shall turn a note into a task on a board (slug or id) and column of the note's project, as `POST /notes/{id}/to-task`.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the task exists and the note shows `became_task_key`; refused for a reviewer.

### REQ-TT-030-34: list_note_comments
- **Statement:** The `list_note_comments` tool shall return a note's comments, oldest first.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a comment added before is listed; refused (not found) for a stranger.

### REQ-TT-030-35: add_note_comment
- **Statement:** The `add_note_comment` tool shall add a markdown comment to a note, marked as Claude's.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the comment's author is `claude`; refused for a role REST refuses.

## Slice 4: analytics and reports

### REQ-TT-030-36: get_flow
- **Statement:** The `get_flow` tool shall return the Flow tab's numbers for the given period, board, tag, time zone and review column, as `GET /projects/{ref}/analytics/flow`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** same result as the REST route for the same arguments; refused for a non-admin.

### REQ-TT-030-37: get_blockers
- **Statement:** The `get_blockers` tool shall return the Blockers tab's numbers, as `GET /projects/{ref}/analytics/blockers`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** same result as REST; refused for a non-admin.

### REQ-TT-030-38: get_forecast
- **Statement:** The `get_forecast` tool shall return the forecast for a target (`open` or `milestone:<id>`) and an optional `by` date, as `GET /projects/{ref}/analytics/forecast`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** same result as REST on the same day; refused for a non-admin.

### REQ-TT-030-39: get_milestone_forecasts
- **Statement:** The `get_milestone_forecasts` tool shall return the 85 % date of every milestone against its target, as `GET /projects/{ref}/analytics/forecast/milestones`.
- **Type:** interface  **Source:** scope.md gap table (c)
- **Acceptance criteria:** a milestone with open tasks is listed; refused for a non-admin.

### REQ-TT-030-40: get_people
- **Statement:** The `get_people` tool shall return the People tab with its rules: admins see every row, other members only their own, nothing when `people_metrics` is off.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** an editor gets only their own row; with `people_metrics` off the tool is refused (not found).

### REQ-TT-030-41: get_kpi_tasks
- **Statement:** The `get_kpi_tasks` tool shall return the tasks behind one KPI number (`kpi` plus the drill parameters), as `GET /projects/{ref}/analytics/tasks`.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** the `done` list has as many rows as the `get_kpis` number; another member's `person` drill is refused for a non-admin.

### REQ-TT-030-42: export_analytics_csv
- **Statement:** The `export_analytics_csv` tool shall return one drill-down list as CSV text with its file name, through `export.analytics_csv`, and record one `analytics.exported` security event per call.
- **Type:** interface, security  **Source:** scope.md gap table, D4
- **Acceptance criteria:** the text equals the REST download's; one `analytics.exported` event with the filters only; refused for a non-admin.

### REQ-TT-030-43: list_report_schedules
- **Statement:** The `list_report_schedules` tool shall return a project's report schedules with webhook URLs masked.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** a schedule is listed; refused for a non-admin.

### REQ-TT-030-44: create_report_schedule
- **Statement:** The `create_report_schedule` tool shall create a schedule (name, frequency, weekday or day of month, hour, time zone, tab, filters, retention, active) and shall not accept a webhook URL.
- **Type:** functional, security  **Source:** scope.md gap table, D5
- **Acceptance criteria:** the schedule exists with no webhook; the tool has no `webhook_url` argument; refused for a non-admin.

### REQ-TT-030-45: update_report_schedule
- **Statement:** The `update_report_schedule` tool shall change the values passed, and shall only keep or clear (`remove_webhook=true`) a webhook, never set one.
- **Type:** functional, security  **Source:** scope.md gap table, D5
- **Acceptance criteria:** the hour changes; a webhook set through REST stays until `remove_webhook=true`; refused for a non-admin.

### REQ-TT-030-46: delete_report_schedule
- **Statement:** The `delete_report_schedule` tool shall delete a schedule with the REST rules.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** the schedule is gone; refused for a non-admin.

### REQ-TT-030-47: run_report_schedule
- **Statement:** The `run_report_schedule` tool shall make one run of a schedule at once, as `POST .../schedules/{id}/run`.
- **Type:** functional  **Source:** scope.md gap table
- **Acceptance criteria:** a run with status `ok` and its files is returned; refused for a non-admin.

### REQ-TT-030-48: list_report_runs
- **Statement:** The `list_report_runs` tool shall return a project's runs, newest first, optionally for one schedule.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** the run made before is listed; refused for a non-admin.

### REQ-TT-030-49: get_report_run
- **Statement:** The `get_report_run` tool shall return one run with its snapshot and file names.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** the snapshot holds the KPI numbers; refused for a non-admin.

### REQ-TT-030-50: get_report_file
- **Statement:** The `get_report_file` tool shall return the CSV text of one file of a run.
- **Type:** interface  **Source:** scope.md gap table
- **Acceptance criteria:** the text equals the REST file's; an unknown name is refused (not found).

## Slice 5: sessions and the D1 deletes

### REQ-TT-030-51: list_sessions
- **Statement:** The `list_sessions` tool shall return the sessions the person may read, filtered by project, branch, status and days, as `GET /sessions`.
- **Type:** interface  **Source:** scope.md gap table (c)
- **Acceptance criteria:** the person's own session is listed; another person's session without a project is not.

### REQ-TT-030-52: get_session
- **Statement:** The `get_session` tool shall return one session with its notes and tasks, as `GET /sessions/{ref}`.
- **Type:** interface  **Source:** scope.md gap table (c)
- **Acceptance criteria:** the detail lists a linked task; another person's session without a project is refused (not found).

### REQ-TT-030-53: delete_board with safeguards
- **Statement:** WHEN `delete_board` is called without `confirm=true`, the tool shall refuse and change nothing; otherwise it shall delete the board with the REST rules: a board with tasks needs `move_to` (another board) or `delete_tasks=true`, never both.
- **Type:** functional, security  **Source:** scope.md D1 (c)
- **Acceptance criteria:** refused without `confirm`; refused with tasks and neither option; with `move_to` the tasks are on the other board; refused for a non-admin.

### REQ-TT-030-54: delete_column with safeguards
- **Statement:** WHEN `delete_column` is called without `confirm=true`, the tool shall refuse and change nothing; otherwise it shall delete the column with the REST rules: a column with tasks needs `move_to` (another column of the board).
- **Type:** functional, security  **Source:** scope.md D1 (c)
- **Acceptance criteria:** refused without `confirm`; refused with tasks and no `move_to`; with `move_to` the tasks moved; refused for a non-admin.

### REQ-TT-030-55: delete_field with confirmation
- **Statement:** WHEN `delete_field` is called without `confirm=true`, the tool shall refuse and change nothing; otherwise it shall delete the field definition and its values, as REST.
- **Type:** functional, security  **Source:** scope.md D1 (c)
- **Acceptance criteria:** refused without `confirm`, the values still there; with it the field and its values are gone; refused for a non-admin.

## Cross-cutting

### REQ-TT-030-56: Project deletion stays out of MCP
- **Statement:** The MCP server shall offer no tool that deletes a project.
- **Type:** security  **Source:** scope.md D1 (c)
- **Acceptance criteria:** no tool name or description deletes a project; `DELETE /projects/{id}` is in the coverage test's exclusions with that reason.

### REQ-TT-030-57: Every REST route has an MCP counterpart or a reason
- **Statement:** The test suite shall list every `/api` route and fail WHEN one is neither mapped to an existing MCP tool nor listed as excluded (security, users, tokens, members and access, the event stream, hook plumbing, project deletion), or WHEN a mapped tool does not exist.
- **Type:** verification  **Source:** task acceptance criteria, D2, D7
- **Acceptance criteria:** adding a route without a mapping fails the test; a mapping to a missing tool fails it.

### REQ-TT-030-58: Webhook URLs and secrets never leave through MCP
- **Statement:** No MCP tool shall return a webhook URL other than in its masked form, nor a token, password, TOTP secret or session cookie.
- **Type:** security  **Source:** risk.md RISK-TT-030-03, RISK-TT-030-04
- **Acceptance criteria:** with a webhook set through REST, the outputs of `list_report_schedules`, `update_report_schedule`, `run_report_schedule`, `list_report_runs` and `get_report_run` do not contain the URL's path.

### REQ-TT-030-59: Every tool is documented
- **Statement:** `docs/mcp-tools.md` shall describe every registered MCP tool, with its arguments and the role it needs.
- **Type:** documentation  **Source:** task acceptance criteria
- **Acceptance criteria:** a test fails when a tool name from `mcp.list_tools()` is missing from `docs/mcp-tools.md`.
