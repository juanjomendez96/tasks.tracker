---
title: "Requirements: TT-017"
summary: "Requirements of TT-017: Tabs on the Analytics page; Periods of 180 and 365 days; Completion rate and 11 more."
type: "spec"
status: "done"
tags: ["spec", "tt-017"]
aliases: ["TT-017"]
related: []
updated: 2026-11-03
---

# Requirements: TT-017

_EARS wording. Status: draft for gate G2. Total: 14 requirements. "Done entry" = a task entering a done
column (as in TT-009); "first done entry" = the earliest one of a task. Local dates use the caller's time zone;
"today" is the local date now. All numbers obey the board and tag filters unless stated._

### REQ-TT-017-01: Tabs on the Analytics page
- **Statement:** WHILE the Analytics page is open, the page shall show the tabs Overview and Dates, keep the chosen tab in the URL as `tab=` and keep the period, board and tag filters when the tab changes.
- **Type:** usability
- **Source:** TT-016 page layout; scope.md
- **Acceptance criteria:**
  - No `tab` or an unknown value shows Overview; `tab=dates` shows Dates after a reload.
  - Switching tabs keeps `period`, `board` and `tag` in the URL and on screen.

### REQ-TT-017-02: Periods of 180 and 365 days
- **Statement:** WHEN a period of 7, 30, 90, 180 or 365 days is asked for, the system shall compute every number for that window; any other value shall be refused with HTTP 422.
- **Type:** functional
- **Source:** TT-016 D4
- **Acceptance criteria:**
  - The period switch offers 7, 30, 90, 180 and 365 days; weeks of the longer windows start on Monday as today.

### REQ-TT-017-03: Completion rate
- **Statement:** WHEN the KPIs are asked for, the system shall return the completion rate as done entries in the period ÷ tasks created in the period × 100, or none when no task was created.
- **Type:** functional
- **Source:** TT-016 §1
- **Acceptance criteria:**
  - The two counts equal the lengths of the existing `throughput` and `created` drill-downs for the same filters.
  - Rounded to one decimal; can exceed 100.

### REQ-TT-017-04: On time vs late
- **Statement:** WHEN the KPIs are asked for, the system shall count the tasks whose first done entry is in the period and that have a due date as on time (local done date ≤ due date) or late (after), and list each group with the days late.
- **Type:** functional
- **Source:** TT-016 §1; scope.md P2
- **Acceptance criteria:**
  - Tasks without a due date are in neither group and are counted separately as "no due date".
  - Drill `on_time` and `late` list the tasks; `late` rows carry days late (done date − due date, ≥ 1).

### REQ-TT-017-05: Done by board, tag and priority
- **Statement:** WHEN the KPIs are asked for, the system shall group the period's done entries by the board of the task, by tag and by priority, each group with its count and its drill-down.
- **Type:** functional
- **Source:** TT-016 §1; scope.md P1
- **Acceptance criteria:**
  - The board groups add up to the Throughput number.
  - A task with several tags counts in each tag; tasks with none are in "No tag".
  - Priorities are listed low, medium, high, urgent, including zero counts.

### REQ-TT-017-06: Lead time trend
- **Statement:** WHEN the KPIs are asked for, the system shall return for each week of the window the median and 85th percentile lead time in days of the tasks whose first done entry falls in that week, or none for a week without one.
- **Type:** functional
- **Source:** TT-016 §1
- **Acceptance criteria:**
  - A week's values use the same percentile function as the Lead time tile; its drill lists those tasks.

### REQ-TT-017-07: Due soon
- **Statement:** WHEN the KPIs are asked for, the system shall count the open tasks whose due date is from today to today + 6 days, and the drill-down shall list them, or, when asked for 14 days, those due from today to today + 13 days.
- **Type:** functional
- **Source:** TT-016 §4
- **Acceptance criteria:**
  - Overdue tasks (due before today) are not due soon. The period does not apply.

### REQ-TT-017-08: Overdue by age
- **Statement:** WHEN the KPIs are asked for, the system shall split the open overdue tasks into 1–7, 8–30 and 31+ days late (today − due date), each with its drill-down.
- **Type:** functional
- **Source:** TT-016 §4
- **Acceptance criteria:**
  - The three buckets add up to the existing Overdue number.

### REQ-TT-017-09: Open tasks without a due date
- **Statement:** WHEN the KPIs are asked for, the system shall return how many open tasks have no due date, their share of all open tasks (none when there are no open tasks), and list them.
- **Type:** functional
- **Source:** TT-016 §4

### REQ-TT-017-10: Planned vs actual
- **Statement:** WHEN the KPIs are asked for, the system shall list the tasks whose first done entry is in the period and that have both a start and a due date, each with planned days (due − start) and actual days (local done date − start), and return the medians of both and how many took longer than planned.
- **Type:** functional
- **Source:** TT-016 §4
- **Acceptance criteria:**
  - A task done before its start date has negative actual days and is still listed.

### REQ-TT-017-11: Milestone progress
- **Statement:** WHEN the KPIs are asked for, the system shall return each milestone of the project, ordered by target date, with its tasks done, its tasks in total, its target date and whether it is at risk, which is when tasks are still open and the target date is within 7 days from today or already past.
- **Type:** functional
- **Source:** TT-016 §4; scope.md P3
- **Acceptance criteria:**
  - Done = in a done column now; the period does not apply; board and tag filters do.
  - A milestone without tasks is listed with 0 / 0 and is not at risk.
  - Its drill-down lists all its tasks.

### REQ-TT-017-12: A number is the length of its list
- **Statement:** WHEN any number of this slice is shown, the drill-down for the same filters shall list exactly that many rows.
- **Type:** data integrity
- **Source:** CLAUDE.md analytics rule; RISK-TT-017-01 control

### REQ-TT-017-13: The new tiles and charts
- **Statement:** WHEN the Overview or Dates tab is open, the page shall show the numbers of REQ-TT-017-03 to REQ-TT-017-11 as tiles, charts or a table, and a click on any number, bar or row shall open its drill-down.
- **Type:** usability
- **Source:** TT-016 page layout
- **Acceptance criteria:**
  - Overview adds completion rate, done-by (switch board / tag / priority) and the lead time trend.
  - Dates shows on time vs late, due soon, overdue by age, no due date, planned vs actual and the milestone table.
  - Charts come from `echarts.ts` only and do not animate with reduced motion.

### REQ-TT-017-14: Fast enough
- **Statement:** WHEN the project has 1,000 tasks and 10,000 activity rows, the Overview tiles shall appear within 1 second and the Dates tab within 1 second of being opened.
- **Type:** usability
- **Source:** TT-009 performance budget; RISK-TT-017-03 control
