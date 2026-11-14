---
title: "Requirements: TT-024"
summary: "Requirements of TT-024: Done, created and commented per person; Reviews per person; Times and open work per person and 7 more."
type: "spec"
status: "done"
tags: ["spec", "tt-024"]
aliases: ["TT-024"]
related: []
updated: 2026-11-06
---

# Requirements: TT-024

_EARS wording. Status: draft for gate G2. Total: 10 requirements._

Attribution: every figure comes from `activity_log` rows of the project's tasks. A row with `actor = "user"`
belongs to the person `actor_user_id`; a row with `actor = "claude"` belongs to **Claude** (P2). The period,
board and tag filters select the tasks and the window as on the other tabs.

### REQ-TT-024-01: Done, created and commented per person
- **Statement:** WHEN the People tab is shown, the system shall count for each person and for Claude: tasks whose first done entry in the period was their move (**done**), tasks whose `created` row in the period is theirs (**created**), and their `commented` rows on tasks in the period (**commented**).
- **Type:** functional
- **Source:** TT-016 section 10
- **Acceptance criteria:**
  - A task counts once for done (first done entry, as TT-009) and once for created.
  - Rows made through Claude go to the Claude row; the person's row notes "+N via Claude" (P2).

### REQ-TT-024-02: Reviews per person
- **Statement:** WHEN the People tab is shown, the system shall count for each person their moves in the period out of the review column picked on the page, as **passed** (to a column further right on the board) or **sent back** (to a column further left).
- **Type:** functional
- **Source:** scope.md P3; TT-016 D2
- **Acceptance criteria:**
  - Default review column: the column named "Review" (case-insensitive) of each board; with none, reviews show "—".
  - Moves to another board count as passed.

### REQ-TT-024-03: Times and open work per person
- **Statement:** WHEN the People tab is shown, the system shall give for each person the median lead time and median cycle time (days) of the tasks counted as their done, and the number of open tasks whose `created` row is theirs.
- **Type:** functional
- **Source:** TT-016 section 10
- **Acceptance criteria:**
  - Lead and cycle time follow the TT-009 definitions; "—" with no done tasks.
  - Open tasks created is not limited to the period.

### REQ-TT-024-04: Every number has its list
- **Statement:** WHEN a viewer opens a person's number, the system shall list the tasks behind it, and their number shall equal the count shown.
- **Type:** data integrity
- **Source:** CLAUDE.md analytics rule
- **Acceptance criteria:**
  - Drill-down KPIs `person_done`, `person_created`, `person_commented`, `person_reviews`, `person_open_created`, each with a `person` parameter (user id or `claude`); the same privacy rules apply to them.

### REQ-TT-024-05: Project admins see everyone
- **Statement:** WHEN a project admin opens the People tab of a project with the setting on, the system shall return a row for each person with activity in the window or a current membership, and one for Claude.
- **Type:** security
- **Source:** TT-016 D8
- **Acceptance criteria:**
  - Disabled or removed people still appear by username, marked as such, when they have activity in the window.

### REQ-TT-024-06: Everyone else sees only themselves
- **Status:** superseded by REQ-TT-036-01 (TT-036, maintainer's decision 2026-11-06): non-admins get 404, own row included.
- **Statement:** WHEN a project member who is not a project admin asks for per-person figures, the system shall return only their own row and refuse any other person's row or list with 403.
- **Type:** privacy
- **Source:** TT-016 D8; scope.md P1; RISK-TT-024-01 control
- **Acceptance criteria:**
  - Tested for editor, reviewer and project auditor: own row only; another person's drill-down → 403.
  - An application auditor who is not a member gets nothing about anyone (404, as for other project data they cannot administer).
  - Non-members get 404.

### REQ-TT-024-07: The project setting
- **Statement:** WHILE a project's `people_metrics` setting is off, the system shall refuse every per-person request for that project with 404 and the UI shall not show the People tab.
- **Type:** privacy
- **Source:** TT-016 D8; scope.md P4; RISK-TT-024-01 control
- **Acceptance criteria:**
  - Default on (P4); only project admins change it (existing project update rule).
  - Turning it off hides the tab for everyone, including admins and the person themselves.

### REQ-TT-024-08: No rankings
- **Statement:** The system shall order the rows by username with Claude last, and the UI shall offer no sorting, colouring, highlighting or charting by any metric.
- **Type:** privacy
- **Source:** TT-016 D8; RISK-TT-024-02 control
- **Acceptance criteria:**
  - The API returns rows in username order regardless of the numbers.
  - Column headers are not sortable; no bars or heat colours on per-person numbers.

### REQ-TT-024-09: People tab
- **Statement:** WHERE per-person figures may be shown, the UI shall show a People tab with the table, the review column picker, a line saying who can see these numbers, and for non-admins only their own row.
- **Type:** usability
- **Source:** TT-016 page layout; scope.md P1
- **Acceptance criteria:**
  - A non-admin member who opens Analytics sees only the People tab.
  - The text "Only project admins and each person can see these numbers" is shown.

### REQ-TT-024-10: Within the performance budget
- **Statement:** The system shall answer the People tab within 1 second on the analytics performance data set (1,000 tasks, 10,000 activity rows).
- **Type:** usability (performance)
- **Source:** CLAUDE.md performance budget
- **Acceptance criteria:**
  - Measured by an e2e timing test like the existing analytics one.
