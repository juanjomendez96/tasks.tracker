---
title: "Design: TT-030"
summary: "Status: G2+G3 approved (relayed). Follows the G1 decisions (D1 = c, D4 = a, D5 = b, D6 = a, D8 = a)."
type: "spec"
status: "done"
tags: ["spec", "tt-030"]
aliases: ["TT-030"]
related: []
updated: 2026-11-04
---

# Design: TT-030

_Status: G2+G3 approved (relayed). Follows the G1 decisions (D1 = c,
D4 = a, D5 = b, D6 = a, D8 = a)._

## Approach
- Every new tool follows the existing pattern in `mcp_server.py`: `@tool`, `_principal()`, one
  `SessionLocal()`, resolve the references (project/board slug or id via `projects.get_project` and
  `boards.get_board_row`, column name or id via `boards.resolve_column`, task key or id via
  `tasks.resolve_id`), call **the same service function as the REST route**, return the REST response
  schema dumped with `_dump` / `model_dump(mode="json")`. Domain errors become `ToolError` through the
  existing `tool` decorator. No tool runs a query (TEST-TT-010-26 keeps checking `mcp_server.py`).
- Write tools return what the REST route returns; for a 204 route they return `{"deleted": <id>}`.
- Optional "only what you pass" arguments use `_given`. Arguments that can be cleared take `""` to clear
  (as `start_date` and `milestone` already do), so `None` always means "unchanged".
- Delete tools for structure (D1 = c) take `confirm: bool = False` and raise `ToolError("pass confirm=true
  to delete ...")` before opening a database session when it is false.
- One small service addition: `fields.resolve(db, principal, project_id, ref)` (key or id, like
  `milestones.resolve`), so `update_field` / `delete_field` take a field key without a query in the tool.

## Tools

Arguments: `project`, `board` slug or id (board defaults to the first); `column` name or id; `task_id` key
or id. Every tool's role is the REST route's.

### Slice 1: tasks, comments, ideas, milestones
| Tool (REQ) | Arguments | Service | REST route |
|---|---|---|---|
| `create_task` + `due_date` (01) | `due_date: str \| None` | `tasks.create_task` | `POST /tasks` |
| `update_task` + `due_date` (02), `parent` (03) | `due_date: str \| None` (`""` clears), `parent: int \| str \| None` (`""` clears; else `tasks.resolve_id`) | `tasks.update_task` | `PATCH /tasks/{id}` |
| `delete_task` (04) | `task_id` | `tasks.delete_task` | `DELETE /tasks/{id}` |
| `get_task_history` (05) | `task_id` | `tasks.list_activity` | `GET /tasks/{id}/activity` |
| `list_task_sessions` (06) | `task_id` | `sessions.sessions_for_task` | `GET /tasks/{id}/sessions` |
| `delete_comment` (07) | `comment_id: int` | `comments.delete_comment` | `DELETE /comments/{id}` |
| `get_idea` (08) | `idea_id: int` | `ideas.idea_detail` | `GET /ideas/{id}` |
| `delete_idea` (09) | `idea_id: int` | `ideas.delete_idea` | `DELETE /ideas/{id}` |
| `list_milestones` (10) | `project` | `milestones.list_milestones` | `GET /projects/{ref}/milestones` |
| `update_milestone` (11) | `milestone_id: int`, `name`, `date`, `description` (all optional) | `milestones.update_milestone` | `PATCH /milestones/{id}` |
| `delete_milestone` (12) | `milestone_id: int` | `milestones.delete_milestone` | `DELETE /milestones/{id}` |

### Slice 2: projects, boards, columns, fields, views, tags
| Tool (REQ) | Arguments | Service | REST route |
|---|---|---|---|
| `list_projects` + `archived` (13) | `archived: bool = False` | `projects.list_projects(include_archived=)` | `GET /projects` |
| `update_project` + (14) | `key`, `icon`, `archived: bool`, `people_metrics: bool` (all optional); `settings` built from `priority_colors` / `people_metrics` passed only | `projects.update_project` | `PATCH /projects/{id}` |
| `get_project_activity` (15) | `project`, `limit: int = 100` | `activity.list_project_activity` | `GET /projects/{id}/activity` |
| `list_boards` with optional `project` (16) | `project: str \| None = None` | `boards.list_all_boards` when absent, else `boards.list_boards` | `GET /boards`, `GET /projects/{ref}/boards` |
| `update_board` (17) | `project`, `board`, `name`, `color` | `boards.update_board` | `PATCH /boards/{id}` |
| `reorder_boards` (18) | `project`, `boards: list[str]` | `boards.reorder_boards` | `PUT /projects/{id}/boards/order` |
| `reorder_columns` (19) | `project`, `columns: list[str]`, `board` | `boards.reorder_columns` | `PUT /boards/{id}/columns/order` |
| `list_fields` (20) | `project` | `fields.list_fields` | `GET /projects/{id}/fields` |
| `update_field` (21) | `project`, `field` (key or id), `label`, `options: list[str]`, `show_on_card`, `position` | `fields.resolve`, `fields.update_field` | `PATCH /fields/{id}` |
| `list_views` (22) | `project`, `board` | `views.list_views` | `GET /boards/{id}/views` |
| `create_view` (23) | `project`, `name`, `filters: dict`, `board` | `views.create_view` | `POST /boards/{id}/views` |
| `update_view` (24) | `view_id: int`, `name`, `filters` | `views.update_view` | `PATCH /views/{id}` |
| `delete_view` (25) | `view_id: int` | `views.delete_view` | `DELETE /views/{id}` |
| `list_tags` (26) | `project` | `tags.list_tags_for` | `GET /projects/{id}/tags` |
| `clear_tag_color` (27) | `project`, `tag` | `tags.clear_color` | `DELETE /projects/{id}/tags/{name}` |

### Slice 3: canvas
| Tool (REQ) | Arguments | Service | REST route |
|---|---|---|---|
| `get_canvas` (28) | `project` | `canvas.list_canvas` | `GET /projects/{ref}/canvas` |
| `delete_note` (29) | `note: int` | `canvas.delete_note` | `DELETE /notes/{id}` |
| `create_note_group` (30) | `project`, `title = ""`, `color = "grey"`, `x`, `y`, `width`, `height` | `canvas.create_group` | `POST /projects/{ref}/note-groups` |
| `update_note_group` (31) | `group: int`, `title`, `color`, `x`, `y`, `width`, `height` | `canvas.update_group` | `PATCH /note-groups/{id}` |
| `delete_note_group` (32) | `group: int` | `canvas.delete_group` | `DELETE /note-groups/{id}` |
| `note_to_task` (33) | `note: int`, `board`, `column`, `title` | `canvas.to_task` | `POST /notes/{id}/to-task` |
| `list_note_comments` (34) | `note: int` | `comments.list_note_comments` | `GET /notes/{id}/comments` |
| `add_note_comment` (35) | `note: int`, `text` | `comments.add_note_comment` | `POST /notes/{id}/comments` |

### Slice 4: analytics and reports
Analytics tools take the page's filters with the REST names and defaults: `period = 30` (named `days` in
the existing `get_kpis`; the new tools use `period`, as REST), `board`, `tag`, `tz = "UTC"`.
| Tool (REQ) | Arguments | Service | REST route |
|---|---|---|---|
| `get_flow` (36) | filters, `review: int \| None` | `analytics.flow` | `GET .../analytics/flow` |
| `get_blockers` (37) | filters | `analytics.blockers` | `GET .../analytics/blockers` |
| `get_forecast` (38) | `project`, `target`, `by`, `board`, `tag`, `tz` | `forecast.forecast` | `GET .../analytics/forecast` |
| `get_milestone_forecasts` (39) | `project`, `board`, `tag`, `tz` | `forecast.milestone_forecasts` | `GET .../analytics/forecast/milestones` |
| `get_people` (40) | filters, `review` | `people.people` | `GET .../analytics/people` |
| `get_kpi_tasks` (41) | `project`, `kpi`, filters, `week`, `column`, `actor`, `group`, `days`, `bucket`, `milestone`, `review`, `target`, `person` | `analytics.tasks_for` | `GET .../analytics/tasks` |
| `export_analytics_csv` (42) | `project`, `kind`, the drill parameters of `export.csv` | `export.analytics_csv` (records `analytics.exported`) | `GET .../analytics/export.csv` |
| `list_report_schedules` (43) | `project` | `reports.list_schedules` | `GET .../reports/schedules` |
| `create_report_schedule` (44) | `project`, `name`, `frequency`, `hour`, `timezone`, `tab`, `weekday`, `day_of_month`, `period`, `board`, `tag`, `retention = 12`, `active = True`; **no** `webhook_url` | `reports.create_schedule` | `POST .../reports/schedules` |
| `update_report_schedule` (45) | `project`, `schedule: int`, the same values optional, `remove_webhook: bool = False` (sends `webhook_url=None` only when true) | `reports.update_schedule` | `PATCH .../reports/schedules/{id}` |
| `delete_report_schedule` (46) | `project`, `schedule: int` | `reports.delete_schedule` | `DELETE .../reports/schedules/{id}` |
| `run_report_schedule` (47) | `project`, `schedule: int` | `reports.run_now` | `POST .../reports/schedules/{id}/run` |
| `list_report_runs` (48) | `project`, `schedule: int \| None` | `reports.list_runs` | `GET .../reports/runs` |
| `get_report_run` (49) | `project`, `run: int` | `reports.get_run` | `GET .../reports/runs/{id}` |
| `get_report_file` (50) | `project`, `run: int`, `name` | `reports.run_file` | `GET .../reports/runs/{id}/files/{name}` |

### Slice 5: sessions and the D1 deletes
| Tool (REQ) | Arguments | Service | REST route |
|---|---|---|---|
| `list_sessions` (51) | `project`, `limit = 50`, `branch`, `status`, `since`, `until` (days, inclusive) | `sessions.list_sessions` | `GET /sessions` |
| `get_session` (52) | `session` | `sessions.detail` | `GET /sessions/{ref}` |
| `delete_board` (53) | `project`, `board`, `confirm`, `move_to: str \| None` (board), `delete_tasks: bool = False` | `boards.delete_board` | `DELETE /boards/{id}` |
| `delete_column` (54) | `project`, `column`, `confirm`, `board`, `move_to: str \| None` (column of the same board) | `boards.delete_column` | `DELETE /columns/{id}` |
| `delete_field` (55) | `project`, `field`, `confirm` | `fields.resolve`, `fields.delete_field` | `DELETE /fields/{id}` |

The `since`/`until` day-to-datetime conversion of `GET /sessions` lives in the router today; the tool
repeats those two lines rather than moving them (moving them is a refactor outside this task).

## Coverage test (REQ-TT-030-57)
`backend/tests/test_mcp_coverage.py`: `COVERED: dict[(method, path), tool]` and `EXCLUDED: dict[(method,
path), reason]`. The test walks `app.routes` under `/api`, and asserts every route is in exactly one of
them, every mapped tool is in `mcp.list_tools()`, and no entry names a route that no longer exists.
Everything ships in one PR (D3 as decided), so the test lands complete: no `PENDING` list.
Excluded: `/api/auth/*`, `/api/users*`, `/api/tokens*`, `GET /api/security-events`, `GET /api/events`,
project members, member candidates, `GET /api/projects/access`, board members, `POST
/api/sessions/{ref}/activity` (Stop hook), `DELETE /api/projects/{project_id}` (D1).

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| One tool per REST action, `verb_noun` (D6) | Matches the 34 existing tools; each maps to one route in the coverage test. | One tool per entity with `action`: argument shapes differ per action, harder to describe and test. | |
| `confirm=true` on structure deletes, project delete left out (D1) | A mistaken call cannot drop structure; project delete has no safeguard to keep. | Keep all deletes out: the maintainer wants Claude to control the board. | |
| No webhook URL through MCP (D5) | Closes the exfiltration path; a person sets the URL. | Same as REST: data could leave on a timer by an injected instruction. | |
| Export through `analytics_csv` (D4) | Same audit trail whatever the channel. | `build_csv`: no event; no CSV tool: the task asks for it. | |
| `""` clears, `None` unchanged | Same as `start_date` / `milestone` today. | A separate `clear_*` flag per field: more arguments. | |
| `fields.resolve` in the service | Fields by key without a query in the tool. | Ids only: Claude knows fields by key from `get_board`. | |
| Keep `list_notes`, add `get_canvas` (D8) | Does not break existing prompts. | Replace `list_notes`. | |

No ADR: no new software item, interface between items, SOUP or data flow; the MCP server already calls
these services (the existing role model applies unchanged).

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `backend/app/mcp_server.py` | ~55 tools, arguments on 4 | MCP tools above | REQ-TT-030-01 to 56 |
| `backend/app/services/fields.py` | `resolve` | key or id → `FieldDefinition` | REQ-TT-030-21, 55 |
| `backend/tests/test_mcp_coverage.py` | new | route → tool map | REQ-TT-030-57, 59 |
| `docs/mcp-tools.md`, CLAUDE.md | every tool; D1 rule reworded | | REQ-TT-030-59 |

## SOUP changes
N/A.
