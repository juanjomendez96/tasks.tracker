---
title: "Requirements: TT-010"
summary: "Requirements of TT-010: Store an optional start date on tasks; Refuse a start date after the due date; Edit the start date in the task dialog and 30 more."
type: "spec"
status: "draft"
tags: ["spec", "tt-010"]
aliases: ["TT-010"]
related: []
updated: 2026-11-03
---

# Requirements: TT-010

_One heading per requirement. Ids are `REQ-TT-010-NN` and never reused. EARS wording ("shall"). Gate G2 pending maintainer approval. Dates are ISO 8601 calendar dates (`YYYY-MM-DD`). "Open" means the task's column is not marked "counts as done"; "done" means it is. "Today" and "creation date" are UTC dates (open question 8 in scope.md)._

## Start date

### REQ-TT-010-01: Store an optional start date on tasks
- **Statement:** WHEN a task is created or updated with a `start_date` value, the system shall store it in `tasks.start_date`, and WHEN `start_date` is sent as null, the system shall clear it.
- **Type:** functional
- **Source:** scope.md, In scope "Start date"; ticket "Start date".
- **Acceptance criteria:**
  - A task created with `start_date: "2026-11-10"` returns that value in the API.
  - `PATCH` with `start_date: null` clears it, and the task still returns the other fields unchanged.
  - A task without a start date returns `start_date: null`.

### REQ-TT-010-02: Refuse a start date after the due date
- **Statement:** IF a create or update would leave a task with `start_date` later than `due_date`, THEN the system shall reject the request with HTTP 422 and a message that names both dates, and shall store neither change.
- **Type:** data integrity
- **Source:** ticket "Rules and edge cases"; RISK-04 control.
- **Acceptance criteria:**
  - Creating a task with start after due returns 422 and no task is created.
  - Setting a due date earlier than the existing start date returns 422 and the due date is unchanged.
  - Setting a start date later than the existing due date returns 422.
  - The same rule applies to a drag on the roadmap, because a drag is a `PATCH`.

### REQ-TT-010-03: Edit the start date in the task dialog
- **Statement:** WHEN the user edits the Start property of a task in the task dialog, the system shall send one `PATCH` containing only `start_date`, and the change shall appear in the task's history.
- **Type:** usability
- **Source:** ticket "Task dialog"; CLAUDE.md click-to-edit convention.
- **Acceptance criteria:**
  - The Start property sits next to Due in the Properties rail and uses the same click-to-edit control as Due.
  - One request is sent per change, with only `start_date` in the body.

### REQ-TT-010-04: Start date and milestone through MCP
- **Statement:** WHEN Claude calls `create_task` or `update_task` with `start_date` or `milestone`, the system shall apply the value with the same rules as the REST API, and IF the value is invalid, THEN the system shall raise a `ToolError` that names the problem.
- **Type:** functional
- **Source:** ticket "Claude"; CLAUDE.md MCP error convention.
- **Acceptance criteria:**
  - `update_task(task, start_date="2026-11-10")` sets the start date.
  - `update_task(task, milestone="v0.1.0")` sets the milestone by its name. A name that matches no milestone, or more than one, returns a `ToolError`.
  - A start date after the due date returns a `ToolError` with the same message as REQ-02.

## Milestones

### REQ-TT-010-05: Create, edit and delete milestones
- **Statement:** WHEN a project admin creates, renames, re-dates or deletes a milestone of a project, the system shall store the change, where a milestone has a required name (1 to 120 characters), a required target date and an optional description.
- **Type:** functional
- **Source:** ticket "Milestone" decision; scope.md "Milestone management".
- **Acceptance criteria:**
  - `POST /api/projects/{id}/milestones` with name and target date returns 201 with the milestone.
  - Missing name or date returns 422.
  - `PATCH /api/milestones/{id}` changes only the fields sent.
  - `DELETE /api/milestones/{id}` returns 204.

### REQ-TT-010-06: Keep milestones inside their project
- **Statement:** IF a task is given a milestone that belongs to another project, THEN the system shall reject the request with HTTP 422 and store no change.
- **Type:** data integrity
- **Source:** ticket "Rules and edge cases"; RISK-02 control.
- **Acceptance criteria:**
  - Assigning a milestone of project B to a task of project A returns 422.
  - The same check applies through MCP, returning a `ToolError`.

### REQ-TT-010-07: Keep tasks when a milestone is deleted
- **Statement:** WHEN a milestone is deleted, the system shall keep all its tasks and set their `milestone_id` to null.
- **Type:** data integrity
- **Source:** ticket "Managing milestones".
- **Acceptance criteria:**
  - After deleting a milestone that had three tasks, the three tasks still exist, unchanged except `milestone` is null.

### REQ-TT-010-08: Set a milestone only as an admin
- **Statement:** IF a user who is not a project admin of a task's project sends a change to `milestone_id` of that task, THEN the system shall reject the request with HTTP 403 and store no change. The milestone of a task shall be shown to every user who can see the task, read-only for users who are not project admins.
- **Type:** security
- **Source:** ticket "Managing milestones"; RISK-02 control.
- **Acceptance criteria:**
  - A non-admin `PATCH` with `milestone` returns 403.
  - The task response includes the milestone's id, name and target date for every user who can read the task.

### REQ-TT-010-09: Show milestone to non-admin read-only
- **Statement:** WHERE the current user is not a project admin, the task dialog shall show the Milestone property as read-only text (name and target date), without a picker.
- **Type:** usability
- **Source:** ticket "Managing milestones".
- **Acceptance criteria:**
  - For a non-admin, the Milestone property has no edit control.
  - For an admin, the Milestone property opens the picker of the project's milestones, and choosing one sends `PATCH` with `milestone` only.

### REQ-TT-010-10: Report milestone progress and lateness
- **Statement:** The roadmap shall report for each milestone the count of done tasks and the count of all its tasks, and shall flag the milestone WHEN its target date is before today and at least one of its tasks is open.
- **Type:** functional
- **Source:** ticket "Milestones".
- **Acceptance criteria:**
  - A milestone with 2 done and 5 tasks reports `done: 2, total: 5`.
  - A milestone dated yesterday with an open task is flagged `late: true`. The same milestone with all tasks done is not.

## Roadmap data

### REQ-TT-010-11: One bar for each open dated task, in its board lane
- **Statement:** The roadmap shall contain each open task that has a due date exactly once, in the lane of its board, with a bar from its start date (or, if it has none, its creation date) to its due date.
- **Type:** functional
- **Source:** ticket "Timeline" and acceptance criteria.
- **Acceptance criteria:**
  - A task with a start date and due date is one bar, from start to due, in its board's lane.
  - A task without a start date starts at its creation date.
  - Tasks in two boards appear in two lanes, once each.

### REQ-TT-010-12: Mark finished tasks and overdue tasks
- **Statement:** The roadmap shall mark each done task with a dated bar as `done: true`, and shall mark each open task whose due date is before today as `overdue: true`.
- **Type:** functional
- **Source:** ticket "Timeline", "Rules and edge cases".
- **Acceptance criteria:**
  - A done task appears with `done: true` and no overdue flag.
  - An open task due yesterday has `overdue: true`.

### REQ-TT-010-13: Nest subtasks under their parent
- **Statement:** WHEN a subtask and its parent are both on the roadmap, the roadmap shall give the subtask `parent_id` and place its row directly below the parent when both are in the same lane.
- **Type:** functional
- **Source:** ticket "Lanes"; data-model subtasks rule; open question 4.
- **Acceptance criteria:**
  - A subtask in the same board as its parent is returned with `parent_id` set and `row` directly after the parent's row.
  - A subtask in another board stays in its own board's lane.

### REQ-TT-010-14: Draw arrows for blocking links between visible tasks
- **Statement:** The roadmap shall return one dependency for each `blocks` link whose both tasks are on the roadmap, and shall return no dependency for a link with a task that is not on the roadmap.
- **Type:** functional
- **Source:** ticket "Dependencies".
- **Acceptance criteria:**
  - A `blocks` link between two visible tasks returns one dependency from blocker to blocked.
  - A link to a task not in the filter result returns nothing.

### REQ-TT-010-15: Flag a scheduling conflict
- **Statement:** IF the due date of a blocking task is later than the effective start of the task it blocks, THEN the roadmap shall mark that dependency and the blocked task as `conflict: true`.
- **Type:** functional
- **Source:** ticket "Dependencies"; open question 2.
- **Acceptance criteria:**
  - Blocker due 2026-12-10, blocked task starts 2026-12-01: conflict.
  - Blocker due 2026-11-20, blocked task starts 2026-12-01: no conflict.
  - Dependencies with a done task are not flagged.

### REQ-TT-010-16: List unscheduled open tasks by priority
- **Statement:** The roadmap shall list every open task without a due date in an unscheduled list, ordered from urgent to low priority and then by position.
- **Type:** functional
- **Source:** ticket "Unscheduled".
- **Acceptance criteria:**
  - An open task with no due date, even with a start date, appears in the unscheduled list.
  - Order is urgent, high, medium, low, then position.

### REQ-TT-010-17: List open ideas by quick win
- **Statement:** The roadmap shall list every idea of the project with status `new` or `exploring`, ordered by impact (highest first), then effort (lowest first), with unscored ideas last.
- **Type:** functional
- **Source:** ticket "Later".
- **Acceptance criteria:**
  - Ideas with status `promoted` or `discarded` are not listed.
  - An idea with impact 5 and effort 1 comes before one with impact 5 and effort 3, and both before an unscored idea.

## Interaction

### REQ-TT-010-18: Drag a bar to move or resize it
- **Statement:** WHEN the user drags a bar, the system shall send one `PATCH` that sets both `start_date` and `due_date` to the new dates; WHEN the user drags the start or due end of a bar, the system shall send one `PATCH` that sets only that date. IF the server refuses the change, THEN the roadmap shall return the bar to its previous dates and show the refusal message.
- **Type:** usability
- **Source:** ticket "Interaction"; open question 6.
- **Acceptance criteria:**
  - Dragging a bar two days later changes both dates by two days, in one request and one history entry.
  - Dragging the due end changes only `due_date`.
  - A drag that would make start later than due is refused, and the bar snaps back.

### REQ-TT-010-19: Schedule an unscheduled task by dropping it on the timeline
- **Statement:** WHEN the user drops an unscheduled task on the timeline at a date, the system shall send one `PATCH` that sets only `due_date` to that date.
- **Type:** usability
- **Source:** ticket "Interaction".
- **Acceptance criteria:**
  - Dropping an unscheduled task on 2026-12-05 sets `due_date: "2026-12-05"` in one request.
  - The task leaves the unscheduled list and appears as a bar.

### REQ-TT-010-20: Open a task from a bar, highlight a milestone's tasks
- **Statement:** WHEN the user clicks a bar, the system shall open that task's dialog; WHEN the user clicks a milestone marker, the system shall highlight the bars of that milestone's tasks until the user clicks again or clicks elsewhere.
- **Type:** usability
- **Source:** ticket "Timeline" and "Milestones".
- **Acceptance criteria:**
  - Clicking a bar opens the task dialog for that task.
  - Clicking a milestone dims all bars except those of its tasks.

### REQ-TT-010-21: Show the timeline with zoom, today line and milestones
- **Statement:** The roadmap page shall show months across the top, zoomable to weeks and quarters, a today line, and a marker for each milestone on its target date across all lanes with its done and total counts.
- **Type:** usability
- **Source:** ticket "Timeline" and "Milestones".
- **Acceptance criteria:**
  - Zoom control switches between month, week and quarter.
  - A today line is at today's date in every zoom level.
  - Each milestone marker shows `done / total` and sits on its target date.

### REQ-TT-010-22: Keep view state in the URL
- **Statement:** The roadmap shall keep the zoom, the board filter, the tag filter and the months window in the URL, so that reloading or sharing the URL shows the same view.
- **Type:** usability
- **Source:** ticket "Interaction" (sharing).
- **Acceptance criteria:**
  - Choosing week zoom and a board filter, then reloading, keeps both.
  - Opening the same URL in another session shows the same lanes and window.

### REQ-TT-010-23: Restrict the roadmap to project admins
- **Statement:** IF the current user is not a project admin of the project, THEN the system shall refuse the roadmap API, the milestone endpoints, `get_roadmap` and `create_milestone` with HTTP 403 or a `ToolError`, and the web app shall show no Roadmap tab.
- **Type:** security
- **Source:** ticket "Access"; RISK-01 control.
- **Acceptance criteria:**
  - A project member who is not admin gets 403 on `GET /api/projects/{id}/roadmap` and on the milestone endpoints.
  - The same user gets no Roadmap tab in the project.
  - An admin of project A gets 403 for project B.

### REQ-TT-010-24: Give MCP and the page the same roadmap
- **Statement:** WHEN `get_roadmap` is called with the same `board`, `months` and `tag` as the REST endpoint, the system shall return the same tasks, dependencies, unscheduled tasks, ideas and milestones as the endpoint returns.
- **Type:** functional
- **Source:** ticket acceptance criterion "get_roadmap returns the same tasks..."; open question 7.
- **Acceptance criteria:**
  - For a fixed dataset and filter set, the two results are equal after removing the MCP envelope.

### REQ-TT-010-25: Build the roadmap in a fixed number of queries
- **Statement:** The roadmap service shall build the roadmap with a fixed number of database queries that does not grow with the number of tasks, and the routers and MCP tools shall only call that service.
- **Type:** functional (performance)
- **Source:** ticket "How it will be built" (a few queries); CLAUDE.md layering rule.
- **Acceptance criteria:**
  - The query count for 10 tasks equals the query count for 500 tasks.
  - `api/` and `mcp_server.py` contain no roadmap query.

### REQ-TT-010-26: Refresh open roadmaps when dates or milestones change
- **Statement:** WHEN a task's start date, due date or milestone, or a milestone itself, changes, the system shall publish an SSE event for the project, and an open roadmap shall refresh its data without a page reload.
- **Type:** functional
- **Source:** CLAUDE.md "Services publish SSE events"; ticket "How it will be built" (live).
- **Acceptance criteria:**
  - A date change publishes an event that the frontend's SSE handler maps to the roadmap query.
  - Two open roadmap pages show a date change made in one of them within a second.

### REQ-TT-010-27: Record every date and milestone change in history
- **Statement:** WHEN a task's start date, due date or milestone changes, or a milestone is created, changed or deleted, the system shall record the change through `events.record` with a payload that the activity summary can turn into a sentence.
- **Type:** data integrity
- **Source:** CLAUDE.md "New task events should go through events.record"; ticket "Drag" acceptance (history shows change).
- **Acceptance criteria:**
  - A task history shows "started on 2026-11-10" or equivalent text after a start-date change.
  - A milestone change appears in the activity log with entity type `milestone`.

### REQ-TT-010-28: No roadmap animation with reduced motion
- **Statement:** WHILE the user's system setting asks for reduced motion, the roadmap timeline shall turn off ECharts animation for zoom, drag and initial render.
- **Type:** usability
- **Source:** ticket "Rules and edge cases"; CLAUDE.md motion convention.
- **Acceptance criteria:**
  - With reduced motion emulated, zooming and dragging change the chart without a transition.

### REQ-TT-010-29: Keep the roadmap responsive with 500 tasks
- **Statement:** WHEN a roadmap with 500 tasks on screen is requested, the API shall answer within 500 ms, and the page shall render the timeline within 2 seconds.
- **Type:** usability (performance)
- **Source:** ticket acceptance "responsive with 500 tasks"; RISK-03; open question 9.
- **Acceptance criteria:**
  - Measured on the dev stack with 500 seeded tasks: API time under 500 ms, time to first render under 2 s.

### REQ-TT-010-30: Render the timeline with ECharts custom series
- **Statement:** The roadmap timeline shall be drawn with Apache ECharts custom series on one canvas chart, and no other charting or timeline library shall be added for this view.
- **Type:** functional (design constraint)
- **Source:** ticket "Rendering" decision; ADR for ECharts (TT-009 or this change).
- **Acceptance criteria:**
  - The timeline renders as an ECharts canvas.
  - `frontend/package.json` lists `echarts` at the version in the ADR and no other timeline library.

### REQ-TT-010-31: Migration adds nullable columns and the milestones table without backfill
- **Statement:** The migration shall create the `milestones` table and add `tasks.milestone_id` (nullable, foreign key with `ON DELETE SET NULL`) and `tasks.start_date` (nullable), and shall not change existing task rows.
- **Type:** data integrity
- **Source:** ticket "Migrations"; CLAUDE.md "alembic check"; RISK-09.
- **Acceptance criteria:**
  - `alembic check` is clean after the migration.
  - Row counts and existing column values of `tasks` are the same before and after the migration.
  - The migration runs on a restored copy of the dev database.

### REQ-TT-010-32: Use one clock for "today" and creation dates
- **Statement:** The roadmap service shall compute "today" and the date part of a task's creation time in UTC, from a single clock source, so that the today line, overdue flags and creation-date bars agree.
- **Type:** data integrity
- **Source:** RISK-06; open question 8.
- **Acceptance criteria:**
  - With a frozen clock at 23:30 UTC, the today line, overdue flag and creation-date bar use the same date.

### REQ-TT-010-33: Reach every bar and its dates from the keyboard
- **Statement:** The roadmap shall make each bar reachable by keyboard focus, and WHEN the user presses Enter on a focused bar, the system shall open that task's dialog, where Start and Due can be edited with the keyboard.
- **Type:** usability
- **Source:** RISK-05 control.
- **Acceptance criteria:**
  - Tab moves focus through the bars in order.
  - Enter on a focused bar opens the task dialog.
