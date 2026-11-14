---
title: "Requirements: TT-018"
summary: "Requirements of TT-018: Time in each column; Waiting now; Drill into a column and 8 more."
type: "spec"
status: "done"
tags: ["spec", "tt-018"]
aliases: ["TT-018"]
related: []
updated: 2026-11-03
---

# Requirements: TT-018

_EARS wording. Status: draft for gate G2. Total: 11 requirements. "Sample" = tasks that pass the board and
tag filters and whose first entry into a done column falls in the period (the existing lead-time sample).
A visit to a column runs from the move (or creation) that put the task there to the next move out of it,
or to now when the task is still there. Days are calendar days (TT-016 D5), rounded to one decimal._

### REQ-TT-018-01: Time in each column
- **Statement:** WHEN a project admin opens the Flow tab, the system shall show for each column of the boards in view the median and 85th percentile of the total days the tasks of the sample spent in that column, and the number of those tasks.
- **Type:** functional
- **Source:** scope.md In scope; TT-016 slice b
- **Acceptance criteria:**
  - A task's time in a column is the sum of all its visits there, from its creation (first column) or the moves in and out (B1).
  - Only tasks of the sample that visited the column count for that column; a column no sample task visited shows no value.
  - The time in the done column after the first done entry is not counted.
  - Columns are ordered by board position then column position; a column deleted since shows as "deleted column" and is listed after the others.

### REQ-TT-018-02: Waiting now
- **Statement:** WHEN the Flow tab is shown, the system shall show for each column the open tasks currently in it and the days each has spent in its current visit.
- **Type:** functional
- **Source:** scope.md B2
- **Acceptance criteria:**
  - The current visit starts at the last move into the column, or at creation if the task never moved.

### REQ-TT-018-03: Drill into a column
- **Statement:** WHEN a person opens a column's bar, the system shall list the tasks behind it, each with its days in that column, and the list length shall equal the count shown.
- **Type:** data integrity
- **Source:** CLAUDE.md analytics rule; RISK-TT-018-01 mitigation
- **Acceptance criteria:**
  - KPI `time_in_column` with `column=<id>`; KPI `waiting_now` with `column=<id>`.

### REQ-TT-018-04: Review column picker
- **Statement:** WHEN the Flow tab loads without a `review` parameter, the system shall use the column named "Review" (case-insensitive, trimmed) of the selected board, or of the first board that has one when no board is selected; WHEN a person picks another column, the system shall store it in the URL as `review=<column id>`.
- **Type:** functional
- **Source:** TT-016 D2
- **Acceptance criteria:**
  - With no such column and no parameter, the Reviewed tile says "pick a review column" and shows no number.
  - A `review` id that is not a column of the project is refused with 422.

### REQ-TT-018-05: Reviewed
- **Statement:** WHILE a review column is set, the system shall count the tasks of the sample that spent time in it and show the median days they spent there.
- **Type:** functional
- **Source:** TT-016 slice b
- **Acceptance criteria:**
  - KPI `reviewed` lists those tasks with their review days; the tile number is its length.

### REQ-TT-018-06: Sent back
- **Statement:** WHEN a task is moved in the period to a column of the same board with a lower position than the column it left, the system shall count it as sent back, and show the number of tasks sent back at least once and the rework rate (tasks sent back ÷ tasks done in the period).
- **Type:** functional
- **Source:** TT-016 slice b
- **Acceptance criteria:**
  - Positions are the columns' current positions; a move between boards, or to or from a deleted column, is not a backward move.
  - KPI `sent_back` lists every backward move: task, from column, to column, when. The tile counts distinct tasks; the drill counts moves and says so.
  - With no tasks done in the period the rate shows "–", never a division by zero.

### REQ-TT-018-07: Cumulative flow
- **Statement:** WHEN the Flow tab is shown, the system shall show, for each day of the period (each week for 180 and 365 days), how many tasks were in each column at the end of that day, as a stacked area.
- **Type:** functional
- **Source:** TT-016 slice b; scope.md B3
- **Acceptance criteria:**
  - The positions come from creation and the moves; a task deleted since is left out of every day.
  - The count for the last point equals today's tasks per column for the same filters.
  - Done columns are stacked at the bottom.

### REQ-TT-018-08: Cycle time scatter
- **Statement:** WHEN the Flow tab is shown, the system shall draw one dot per task of the existing cycle-time sample at (done date, cycle days), with lines at its median and 85th percentile, and a dot shall open its task.
- **Type:** functional
- **Source:** TT-016 slice b
- **Acceptance criteria:**
  - The dots are exactly the tasks of KPI `cycle_time`, and the lines equal the cycle time tile's values.

### REQ-TT-018-09: Age of open work
- **Statement:** WHEN the Flow tab is shown, the system shall count the open tasks in age buckets of 0–7, 8–30, 31–90 and more than 90 days since creation, and a bucket shall open its tasks.
- **Type:** functional
- **Source:** TT-016 slice b
- **Acceptance criteria:**
  - KPI `age` with `bucket=0-7|8-30|31-90|90+`; the four lengths add up to the open task count.

### REQ-TT-018-10: Only project admins
- **Statement:** IF a person who is not a project admin asks for the flow numbers or their drill-downs, THEN the system shall refuse as it does for the existing analytics (404 for non-members, 403 for other roles).
- **Type:** security
- **Source:** CLAUDE.md analytics rule; RISK-TT-018-03 mitigation
- **Acceptance criteria:**
  - Checked in the service, tested per role.

### REQ-TT-018-11: Fast enough
- **Statement:** WHEN the project has 1,000 tasks and 10,000 activity rows, the system shall answer the flow summary within 1 second and the Flow tab shall draw within the existing page budget.
- **Type:** usability
- **Source:** TT-009 performance budget; RISK-TT-018-02 mitigation
- **Acceptance criteria:**
  - Measured in the e2e timing test, like the existing tiles.
