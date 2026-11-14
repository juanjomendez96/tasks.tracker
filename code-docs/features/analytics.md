---
title: "Analytics and reports"
summary: "Project-admin KPIs where every number is the length of a list you can open, plus flow, blockers, forecasts, People, CSV export and scheduled reports."
type: "feature"
tags: ["feature", "analytics", "reports"]
aliases: ["TT-009", "TT-018", "TT-019", "TT-021", "TT-022", "TT-023", "TT-024"]
related: ["[[features/roadmap]]", "[[features/home]]", "[[features/subtasks-and-links]]", "[[svc-analytics]]", "[[svc-forecast]]", "[[svc-people]]", "[[svc-export]]", "[[svc-reports]]", "[[ui-analytics]]", "[[0006-use-apache-echarts-for-charts]]", "[[0008-run-scheduled-reports-inside-the-api]]"]
source: ["backend/app/services/analytics.py", "backend/app/services/forecast.py", "backend/app/services/people.py", "backend/app/services/export.py", "backend/app/services/reports.py", "backend/app/services/scheduler.py", "backend/app/api/analytics.py", "backend/app/api/reports.py", "frontend/src/features/analytics/AnalyticsPage.tsx"]
updated: 2026-11-14
---

# Analytics and reports

## What it does

![The Analytics overview](../assets/analytics.png)

Each project has an **Analytics** tab, for project admins only. Other members of the project do not see
it, and the API answers them as if it did not exist (404), People included. It has its own tabs:

- **Overview**: how the work flows.
  - Throughput and created vs completed, per week, and the completion rate (done for every task created)
  - Lead time and cycle time, as median and 85th percentile in days, and the lead time per week
  - Done tasks by board, tag or priority
  - Work in progress per column, with its WIP limit marked
  - Blocked tasks, overdue tasks and the oldest open tasks
  - Claude's share of the work, and the ideas funnel
  - **Boards** (when no board is picked): one row per board with open tasks, tasks done, tasks in
    progress against the columns' WIP limits, blocked, overdue, median lead time and rework. Each number
    opens its tasks; a row (or its filter button) narrows the page to that board
  - **Subtask progress**: how many parents have every subtask done, and which are **ready to close**
    (every subtask done, the parent still open). A subtask counts wherever it sits; the period does not
    apply
- **Dates**: due dates and milestones.
  - Finished on time or late (against the current due date)
  - Due in the next 7 or 14 days, overdue tasks by how late they are, open tasks without a due date
  - Planned days (start to due) against actual days (start to done)
  - Each milestone's progress, marked **at risk** when tasks are still open and its target date is within
    7 days or past, and its **likely date** (85 %), marked **Late** when that is after the target
  - **Forecast**: when the open tasks (under the board and tag filters), or a milestone's open tasks on any
    board, are likely done: three dates, at 50 %, 85 % and 95 % confidence. It replays the last 42 days of
    finished work 10,000 times (a Monte Carlo forecast), so it needs at least 10 tasks done in those days;
    with fewer it says so instead of guessing. **How many by** gives the number of tasks done by a date you
    pick, in 85 % of the runs. The numbers stay the same all day, and the target and date live in the URL.
- **Flow**: where the work spends its time.
  - Time in each column (median and 85th percentile days) for the tasks finished in the period, and how
    many tasks wait in each column now
  - **Reviewed**: tasks that passed through the review column, with the median time there. The review
    column is the one named Review; pick another in the tab (it is kept in the URL)
  - **Sent back**: tasks moved to an earlier column of the same board, and the rework rate (sent back of
    the tasks done)
  - Cumulative flow: tasks in each column at the end of each day (each week for 180 and 365 days)
  - Cycle time per task, one dot each with the median and 85th percentile lines; a dot opens the task
  - Age of open work, in buckets of 0–7, 8–30, 31–90 and 90+ days
- **Blockers**: how long work waits on other tasks.
  - Time blocked: the median days the tasks finished in the period spent blocked, and how many were ever
    blocked. A task is blocked while another task blocks it and that task is still open.
  - Blocked tasks at the end of each week
  - Top blockers: the open tasks that block the most open tasks now, and the longest block they cause; a
    row opens the blocker. A blocker counts wherever it sits, even outside the board or tag filter.
- **People**: per person, and for Claude, in the period: tasks done (who made the first move to a done
  column), created and commented on; reviews (moves out of the review column, passed or sent back); the
  median lead and cycle time of the tasks they finished; open tasks they created. Work done through
  Claude counts on Claude's row, and the person's row says "+N via Claude".
  - Project admins see everyone with activity in the period or a membership. Nobody else sees any row,
    not even their own.
  - Rows are in username order with Claude last. On purpose there is no sorting, colouring or chart by a
    number: these are not rankings.
  - A project admin can turn the tab off in the project's settings (General → "Show per-person
    numbers"); then nobody sees it, and the API answers 404.
  - These are personal data about people's work. Where the tracker is used with employees, check with
    whoever is responsible for data protection (a DPIA may be needed) before relying on them, and keep
    the tab off until then.

The filters are the tab, the period (7, 30, 90, 180 or 365 days), the board and the tag. They live in the URL, so a filtered
page can be linked and shows the same numbers. Click a number or a chart point to list the tasks behind
it, and select a task in the list to open its dialog. Weeks start on Monday, in your browser's time zone.
The numbers refresh when the page opens or a filter changes. They do not update live.

**Export** (top right) downloads any list behind a number as a CSV file, with the filters you chose in
the file name; an open list also has its own **Download CSV** link. The file holds exactly the rows the
list shows, opens in any spreadsheet (UTF-8, ISO dates), and text that a spreadsheet could run as a
formula is written with a leading `'`. Each download is recorded in the security events. **Print / Save
as PDF** opens your browser's print dialog: the printed page shows the project, the filters and the date,
without the sidebar and the controls.

**Reports** (the last tab) schedules a report of a tab, weekly or monthly at an hour in a time zone, with the
page's filters. At that time the app makes a run: it keeps the tab's numbers as they were and every list as a
CSV file, and lists it under **Runs** with its status (late when the app was down at its time, failed with the
reason). **Open report** shows a run as a page of its stored numbers, ready for Print / Save as PDF; **Run now**
makes one at once. A run uses the rights of the person who made the schedule: if they stop being a project
admin or are disabled, the schedule pauses until an admin turns it on again. Each schedule keeps its last runs
(12 by default). A schedule may also call a **webhook** (https only, never your own machine or local network):
it receives the project, the schedule, the filters, five headline numbers and a link to the run, never task
titles or names. Set `TRACKER_PUBLIC_URL` in `.env` to the address people open the app at, so those links work.

## How it works

- **Read only, no table.** [`analytics`](../modules/svc-analytics.md) computes KPIs from tasks and the activity log. Each KPI is a list of items and its number is that list's length, so drill-down and number agree; the page never computes a KPI. Only project admins may read it (`analytics.admin_or_404`: anyone else gets 404, as if there were no Analytics).
- **Tabs.** `TABS` in `AnalyticsPage.tsx` with `tab=` in the URL: Overview (tiles, charts, board comparison), Dates (due dates, milestones, forecast), Flow, Blockers, People and Reports. A tab with heavy numbers fetches its own endpoint instead of growing `KpisOut`.
- **Flow.** Every flow number comes from one replay of each task's moves into visits (`visits()`); the sample is the lead-time sample. **Blockers** replay `linked`/`unlinked`/`deleted` activity and the blocker's moves.
- **Forecasts.** [`forecast`](../modules/svc-forecast.md): a Monte Carlo walk over 42 days of daily throughput, seeded by project, local day and target so tests are exact; runs stop at 730 days.
- **People.** [`people`](../modules/svc-people.md): per-person figures for project admins, only when the project's `people_metrics` setting is on; rows are in username order with Claude last. There are no rankings, colour scales or charts by a per-person number.
- **Export.** [`export`](../modules/svc-export.md): one list as CSV (BOM, CRLF, formula-safe cells); the download is an `analytics.exported` security event.
- **Scheduled reports.** [`reports`](../modules/svc-reports.md) and [`scheduler`](../modules/svc-scheduler.md) ([ADR-0008](../adr/0008-run-scheduled-reports-inside-the-api.md)): a loop in the api lifespan claims due schedules with `FOR UPDATE SKIP LOCKED`; a run is computed as the schedule's creator and stores a snapshot and CSV files. Webhook URLs: https to a public address only, stored encrypted.
- **Charts.** ECharts through `features/analytics/Chart.tsx`, importing only from `features/analytics/echarts.ts` ([ADR-0006](../adr/0006-use-apache-echarts-for-charts.md)).

## Source and tests

Source:

- [`backend/app/services/analytics.py`](../../backend/app/services/analytics.py)
- [`backend/app/services/forecast.py`](../../backend/app/services/forecast.py)
- [`backend/app/services/people.py`](../../backend/app/services/people.py)
- [`backend/app/services/export.py`](../../backend/app/services/export.py)
- [`backend/app/services/reports.py`](../../backend/app/services/reports.py)
- [`backend/app/services/scheduler.py`](../../backend/app/services/scheduler.py)
- [`backend/app/api/analytics.py`](../../backend/app/api/analytics.py)
- [`backend/app/api/reports.py`](../../backend/app/api/reports.py)
- [`frontend/src/features/analytics/AnalyticsPage.tsx`](../../frontend/src/features/analytics/AnalyticsPage.tsx)

Module pages: [analytics](../modules/svc-analytics.md), [forecast](../modules/svc-forecast.md), [people](../modules/svc-people.md), [export](../modules/svc-export.md), [reports](../modules/svc-reports.md), [scheduler](../modules/svc-scheduler.md), [ui analytics](../modules/ui-analytics.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Analytics* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_analytics.py`](../../backend/tests/test_analytics.py)
- [`backend/tests/test_analytics_flow.py`](../../backend/tests/test_analytics_flow.py)
- [`backend/tests/test_analytics_blockers.py`](../../backend/tests/test_analytics_blockers.py)
- [`backend/tests/test_analytics_boards.py`](../../backend/tests/test_analytics_boards.py)
- [`backend/tests/test_analytics_dates.py`](../../backend/tests/test_analytics_dates.py)
- [`backend/tests/test_analytics_people.py`](../../backend/tests/test_analytics_people.py)
- [`backend/tests/test_forecast.py`](../../backend/tests/test_forecast.py)
- [`backend/tests/test_export.py`](../../backend/tests/test_export.py)
- [`backend/tests/test_reports.py`](../../backend/tests/test_reports.py)
- [`backend/tests/test_mcp_analytics.py`](../../backend/tests/test_mcp_analytics.py)
- [`e2e/tests/analytics.spec.ts`](../../e2e/tests/analytics.spec.ts)
- [`e2e/tests/analytics-flow.spec.ts`](../../e2e/tests/analytics-flow.spec.ts)
- [`e2e/tests/analytics-blockers.spec.ts`](../../e2e/tests/analytics-blockers.spec.ts)
- [`e2e/tests/analytics-boards.spec.ts`](../../e2e/tests/analytics-boards.spec.ts)
- [`e2e/tests/analytics-dates.spec.ts`](../../e2e/tests/analytics-dates.spec.ts)
- [`e2e/tests/analytics-export.spec.ts`](../../e2e/tests/analytics-export.spec.ts)
- [`e2e/tests/analytics-forecast.spec.ts`](../../e2e/tests/analytics-forecast.spec.ts)
- [`e2e/tests/analytics-people.spec.ts`](../../e2e/tests/analytics-people.spec.ts)
- [`e2e/tests/analytics-reports.spec.ts`](../../e2e/tests/analytics-reports.spec.ts)
- [`tests/test_echarts_soup.py`](../../tests/test_echarts_soup.py)

Decisions: [ADR-0006](../adr/0006-use-apache-echarts-for-charts.md), [ADR-0008](../adr/0008-run-scheduled-reports-inside-the-api.md).

See also: [roadmap](roadmap.md), [home](home.md), [subtasks-and-links](subtasks-and-links.md).
