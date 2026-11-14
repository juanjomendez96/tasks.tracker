---
title: "Requirements: TT-009"
summary: "Requirements of TT-009: Throughput; Lead time; Cycle time and 16 more."
type: "spec"
status: "draft"
tags: ["spec", "tt-009"]
aliases: ["TT-009"]
related: []
updated: 2026-11-03
---

# Requirements: TT-009

_One heading per requirement. Ids are `REQ-TT-009-NN` and never reused. Use EARS wording ("shall")._

_Status: drafted, awaiting G2 (maintainer). Gate G2+G3 may be one approval for this Class A change._

## Terms used by every KPI

These definitions apply to every requirement below. They are the single source for the rules, and the tests
seed data to check them.

- **Task:** a row of `tasks`. Subtasks are tasks. A deleted task is no longer a row and is never counted.
- **Open task:** a task whose current column is not a done column (`columns.is_done` is false).
- **Done column:** a column whose `is_done` flag is true now. A deleted column is never a done column.
- **Done entry:** a moment when a task enters a done column. There are two kinds:
  1. the **creation entry**: the task was created in a done column (see *Creation column*), at `tasks.created_at`;
  2. a **move entry**: an `activity_log` row with `entity_type = 'task'`, `action = 'moved'` whose payload `to` is a done column, at the row's `created_at`.
- **Creation column:** the column the task was created in. It is the payload `from` of the task's first `moved` row,
  or the task's current column if it has no `moved` row (its column never changed).
- **First done entry:** the earliest done entry of the task. Later done entries are not used for lead or cycle time.
- **First column of a board:** the column with the lowest `position` on that board, as it is now.
- **Filters:** `period` (days, see REQ-TT-009-10), `board` (optional), `tag` (optional). For tasks, the board of a task
  is the board of its **current** column, and the tag filter matches when the task's `tags` contains the tag.
- **Period window:** from 00:00 local time on the day that is `days - 1` local days before today, until now.
  Local means the time zone sent with the request (REQ-TT-009-14).
- **Week:** Monday 00:00 to the next Monday 00:00, in the local time zone. A week is labelled by its Monday date.
- **Days (unit):** a duration in seconds divided by 86400, shown with one decimal place.
- **Median:** `percentile_cont(0.5)`. **85th percentile:** `percentile_cont(0.85)`. Both over the sample; null when the sample is empty.

---

### REQ-TT-009-01: Throughput
- **Statement:** WHEN the analytics are requested for a period, the analytics service shall count, for each week of the period, the done entries (both kinds) whose time falls in that week.
- **Type:** functional
- **Source:** scope.md (KPI: Throughput)
- **Acceptance criteria:**
  - A task moved into a done column on a Tuesday in the period is counted once in that week.
  - A task finished, reopened and finished again is counted twice (once per done entry).
  - A task created directly in a done column is counted once, in the week of its creation.
  - Done entries outside the period are not counted.

### REQ-TT-009-02: Lead time
- **Statement:** WHEN the analytics are requested for a period, the analytics service shall compute, for every task whose first done entry falls in the period, its lead time = first done entry time minus `tasks.created_at`, and shall report the median and the 85th percentile in days, and the number of tasks in the sample.
- **Type:** functional
- **Source:** scope.md (KPI: Lead time)
- **Acceptance criteria:**
  - With three tasks whose lead times are 1, 2 and 10 days, the median is 2.0 and the 85th percentile is the value given by `percentile_cont(0.85)` over those three values, and the sample count is 3.
  - A task that was reopened and finished again uses its first done entry, not the second.
  - A task still open is not in the sample.
  - With no tasks in the sample, both values are null and the count is 0.

### REQ-TT-009-03: Cycle time
- **Statement:** WHEN the analytics are requested for a period, the analytics service shall compute, for every task whose first done entry falls in the period and that has a first move out of its board's first column no later than that entry, cycle time = first done entry time minus the time of its first move out of the first column; it shall report the median and the 85th percentile in days, and the number of tasks in the sample.
- **Type:** functional
- **Source:** scope.md (KPI: Cycle time)
- **Acceptance criteria:**
  - A task created in the first column, moved to Doing after 2 days and moved to Done after 5 days has cycle time 3 days.
  - A task created in Doing (not the first column) and finished is not in the sample.
  - A task created in the first column and finished without leaving it is not in the sample.
  - The median and 85th percentile are computed over the sample only.

### REQ-TT-009-04: Work in progress
- **Statement:** WHEN the analytics are requested, the analytics service shall report, for each column that is not a done column of the selected board or boards, the number of open tasks now in it, its `wip_limit` (null when none), and whether the count is over the limit.
- **Type:** functional
- **Source:** scope.md (KPI: Work in progress)
- **Acceptance criteria:**
  - Done columns are not listed.
  - A column whose count is greater than its `wip_limit` is flagged `over_limit = true`; a count equal to the limit is not over.
  - A column with no limit is never flagged.
  - The period filter does not change WIP. The board and tag filters do.

### REQ-TT-009-05: Blocked
- **Statement:** WHEN the analytics are requested, the analytics service shall report the number of blocked tasks now and, for each, the age in days, where a task is **blocked** when at least one open task has a `blocks` link whose source is that open task and whose target is the task.
- **Type:** functional
- **Source:** scope.md (KPI: Blocked)
- **Acceptance criteria:**
  - A task blocked by an open task is counted; the same task is counted once even with two blockers.
  - A task whose only blocker is in a done column is not blocked.
  - Age = now minus `tasks.created_at`, in days, so "for how long the task has been open" is measured from its creation. The list is ordered by age, oldest first.
  - The blocker may be on another board; the board filter applies to the blocked task only.

### REQ-TT-009-06: Overdue and oldest open tasks
- **Statement:** WHEN the analytics are requested, the analytics service shall report (a) the number of open tasks whose `due_date` is before today in the local time zone, with the list of those tasks ordered by due date, oldest first, and days overdue for each; and (b) the open tasks ordered by `created_at`, oldest first, with their age in days. Both lists show at most 10 tasks; the counts are not limited.
- **Type:** functional
- **Source:** scope.md (KPI: Overdue)
- **Acceptance criteria:**
  - A task due yesterday (local) is overdue; a task due today is not.
  - A done task with a past due date is not overdue.
  - Days overdue = today minus due date, in whole days.
  - With 12 overdue tasks, the count is 12 and the list has 10 rows, oldest due first.

### REQ-TT-009-07: Created vs completed
- **Statement:** WHEN the analytics are requested for a period, the analytics service shall report, for each week of the period, the number of tasks created (`tasks.created_at` in the week), the number of completions (equal to the throughput of REQ-TT-009-01 for that week), and the net change (created minus completed).
- **Type:** functional
- **Source:** scope.md (KPI: Created vs completed)
- **Acceptance criteria:**
  - A task created on Monday and finished the same week adds 1 to created and 1 to completed, net 0 for that week.
  - A week with more created than completed has a positive net.
  - The board and tag filters apply to created tasks by their current board and tags.

### REQ-TT-009-08: Claude's share
- **Statement:** WHEN the analytics are requested for a period, the analytics service shall report, for each week of the period, (a) the number of tasks created by `claude` and by `user`, taken from the actor of each task's `created` activity row; (b) the number of task activity rows by `claude` and by `user`; and (c) the share of Claude as a percentage of (a) and of (b), null when the total is zero.
- **Type:** functional
- **Source:** scope.md (KPI: Claude's share)
- **Acceptance criteria:**
  - A task created through the MCP tool (actor `claude`) counts as created by Claude.
  - Each `activity_log` row with `entity_type = 'task'` in the week counts once for its actor, so a link recorded on both tasks counts twice.
  - Rows of deleted tasks are not counted.
  - With no activity in a week, both shares are null.

### REQ-TT-009-09: Ideas funnel
- **Statement:** WHEN the analytics are requested, the analytics service shall report the number of the project's ideas in each status (`new`, `exploring`, `promoted`, `discarded`, as they are now) and the number of tasks whose `idea_id` points at one of the project's ideas.
- **Type:** functional
- **Source:** scope.md (KPI: Ideas funnel)
- **Acceptance criteria:**
  - Each idea is counted once, in its current status.
  - The tag filter applies to ideas by their `tags`; the board and period filters do not apply to this KPI.
  - A task whose idea was deleted (the link is cleared) is not counted as produced by an idea.

### REQ-TT-009-10: Filters
- **Statement:** WHEN a user changes the period, board or tag, the analytics page shall update every KPI and every chart from the API with the new filters, and the page's URL shall hold the filters as search parameters `period`, `board` and `tag`.
- **Type:** usability
- **Source:** scope.md (Filters)
- **Acceptance criteria:**
  - `period` is one of `7`, `30`, `90`; the default is `30`. Any other value is refused by the API with HTTP 422.
  - `board` is omitted for all boards, or is a board slug or id of the project; an unknown board is refused with HTTP 404.
  - `tag` is optional; with a tag, only tasks and ideas carrying it are counted.
  - Reloading the page with the same URL shows the same numbers.

### REQ-TT-009-11: Drill-down
- **Statement:** WHEN a user clicks a KPI number or a chart point, the analytics page shall list the tasks behind it, and WHEN the user selects a task in that list, the page shall open that task's task dialog.
- **Type:** usability
- **Source:** scope.md (Drill-down)
- **Acceptance criteria:**
  - The API endpoint `GET /api/projects/{id}/analytics/tasks` with the same filters and a `kpi` name returns exactly the tasks the KPI counts. For a week point, it also takes `week` (the Monday date).
  - For count-type KPIs the list length equals the number shown. For median, percentile and percentage KPIs the list is the sample.
  - Each row shows the task key, title, board, column (or "deleted column" when the column is gone) and the time that puts it in the list.
  - Selecting a row opens the existing task dialog.

### REQ-TT-009-12: Access (project admins only)
- **Statement:** IF the requester is not a project admin of the project, THEN the analytics API and the analytics tab shall refuse access, and the analytics tab shall not be shown.
- **Type:** security
- **Source:** RISK-TT-009-01 control; scope.md (Access)
- **Acceptance criteria:**
  - An editor, reviewer or auditor of the project receives HTTP 403 from every analytics endpoint and sees no Analytics tab.
  - An application admin who is not a project admin of the project receives HTTP 403.
  - An anonymous request receives the response TT-007 defines for it (HTTP 401).
  - A project admin receives the data for every board of the project.
  - The check runs in the service layer (the router calls the TT-007 helper), not only in the page.

### REQ-TT-009-13: MCP tool get_kpis
- **Statement:** WHEN Claude calls the `get_kpis` tool with a project, the MCP server shall return the same numbers the analytics API returns for the same arguments, and IF the caller is not a project admin of that project, THEN it shall raise a tool error.
- **Type:** functional
- **Source:** scope.md (Claude)
- **Acceptance criteria:**
  - Arguments are `project` (slug or id, required), `board` (optional), `days` (optional, default 30; 7, 30 or 90 only), `tag` (optional) and `tz` (optional IANA name, default `UTC`). `tag` and `tz` go beyond the ticket's signature only so that the numbers can match the page for the same filters; this is noted in `design.md`.
  - An invalid `days` or `tz` raises a tool error with a message that names the bad value.
  - A non-project-admin caller receives a tool error (not a generic error), per the MCP rule in CLAUDE.md.
  - The tool is read-only: it changes no row and writes no activity.

### REQ-TT-009-14: Time zone and week start
- **Statement:** WHEN the analytics are requested with a time zone `tz`, the analytics service shall compute local days, the period window, the weeks and "today" in that time zone, and shall return all timestamps in UTC.
- **Type:** functional
- **Source:** scope.md (Time zone); ticket decision "browser time zone, Monday weeks"
- **Acceptance criteria:**
  - The page sends the browser's IANA time zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) as `tz`.
  - Weeks start on Monday in the local time zone.
  - A task done at `2026-11-02T04:30:00Z` is in the week labelled `2026-10-26` with `tz = America/New_York` (Sunday 23:30 local), and in the week labelled `2026-11-02` with `tz = UTC`.
  - An unknown time zone name is refused with HTTP 422 (and a tool error for `get_kpis`).
  - Omitting `tz` on the API means `UTC`.

### REQ-TT-009-15: Reduced motion
- **Statement:** WHERE the system asks for reduced motion (`prefers-reduced-motion: reduce`), the analytics page shall draw every chart without animation.
- **Type:** usability
- **Source:** scope.md; CLAUDE.md motion rule; RISK-TT-009-06 control
- **Acceptance criteria:**
  - With reduced motion requested, every ECharts instance on the page is created with `animation: false`.
  - The KPI tiles and the chart containers use the existing motion tokens in `theme.css`, which the reduce block already turns off.
  - Without reduced motion, charts animate as ECharts defaults.

### REQ-TT-009-16: Performance
- **Statement:** WHEN a project has 1,000 tasks and 10,000 activity rows, the analytics API shall answer a request with all KPIs for a 30-day period in under 1 second, and the analytics page shall show its KPI tiles within 1 second after navigation, both measured on the local Docker stack.
- **Type:** usability (performance)
- **Source:** RISK-TT-009-02 control; scope.md
- **Acceptance criteria:**
  - The backend test seeds 1,000 tasks and 10,000 activity rows and asserts the endpoint returns in under 1 second.
  - The Playwright test measures the time from navigation to the visible KPI tiles on the same seeded data, and asserts under 1 second.
  - The measurement is recorded in `verification.md` with the commit.

### REQ-TT-009-17: Data rules across all KPIs
- **Statement:** The analytics service shall apply these data rules to every KPI: (a) deleted tasks are never counted, and activity rows whose task no longer exists are ignored; (b) a task that is reopened is counted again in throughput and in created vs completed, while lead and cycle time use the first done entry; (c) a move into a deleted column is counted in the change counts and in drill-down, but it is never a done entry, because the column's done flag is no longer known, and the UI shows the column as "deleted column"; (d) a task moved across boards counts on the board where it is now; (e) the done flags and WIP limits are read as they are now (no history is kept, so changing a column changes past numbers); (f) subtasks are normal tasks and count like any task.
- **Type:** data integrity
- **Source:** RISK-TT-009-03 control; scope.md rules and edge cases
- **Acceptance criteria:**
  - A test deletes a task that had done entries and asserts none of its entries are counted.
  - A test reopens and re-finishes a task and asserts throughput counts 2 and lead time uses the first.
  - A test moves a task into a deleted column and asserts throughput does not count it, the changes count does, and the drill-down shows "deleted column".
  - A test moves a task across boards and asserts a board-filtered view counts it on the new board only.

### REQ-TT-009-18: One source of numbers
- **Statement:** The analytics page shall display the values returned by the analytics API and shall not compute any KPI value itself; it only formats them.
- **Type:** data integrity
- **Source:** RISK-TT-009-05 control
- **Acceptance criteria:**
  - A Playwright test seeds a project, reads the API response for the same filters, and asserts the tile values on the page match it.
  - Code review confirms no KPI formula exists in `frontend/src/features/analytics` (recorded in `verification.md`).

### REQ-TT-009-19: Third-party chart library (SOUP)
- **Statement:** The analytics page shall use Apache ECharts at one exact version recorded in `frontend/package.json`, and shall import only the ECharts modules it uses (the core module, the line, bar and pie charts, the grid, tooltip and legend components, and the canvas renderer).
- **Type:** security (SOUP)
- **Source:** RISK-TT-009-07 control; ADR "Use Apache ECharts for charts"
- **Acceptance criteria:**
  - `package.json` pins an exact version, not a range, and the version is at least two weeks old when added.
  - The chart module imports only the listed modules from `echarts/core` and `echarts/charts`, `echarts/components`, `echarts/renderers`; a review check confirms no import of the full `echarts` entry point.
  - The licence (Apache-2.0) and the SOUP entry are recorded in the ADR and in `docs/` where SOUP is listed.
