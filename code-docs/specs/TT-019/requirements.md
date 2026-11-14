---
title: "Requirements: TT-019"
summary: "Requirements of TT-019: Blocked intervals from history; Blockers on other boards; Time spent blocked and 5 more."
type: "spec"
status: "done"
tags: ["spec", "tt-019"]
aliases: ["TT-019"]
related: []
updated: 2026-11-03
---

# Requirements: TT-019

_EARS wording. Status: draft for gate G2. Total: 8 requirements. A **blocked interval** of task T by blocker B
starts at the later of (a `linked` row on T with kind `blocked_by` and other B, B leaving a done column) and
ends at the earliest of (an `unlinked` row between T and B, B entering a done column, B's `deleted` row,
T entering a done column, now). Days are calendar days (TT-016 D5), rounded to one decimal._

### REQ-TT-019-01: Blocked intervals from history
- **Statement:** WHEN the blocked numbers are computed, the system shall derive each task's blocked intervals from its link history and its blockers' moves, as defined above, counting overlapping intervals of several blockers only once.
- **Type:** data integrity
- **Source:** scope.md C1, C4; RISK-TT-019-01 mitigation
- **Acceptance criteria:**
  - A blocker that is done, then reopened, blocks again from the moment it leaves the done column, while the link exists.
  - A blocker deleted since ends the interval at its `deleted` row (read without the task join).
  - A `blocks` link that exists today but has no `linked` row (made before history was kept) starts at the link's `created_at`.
  - An `unlinked` row between the pair ends the interval (C4); a later `linked` row starts a new one.
  - Two blockers covering the same day count that day once.

### REQ-TT-019-02: Blockers on other boards
- **Statement:** WHERE a board or tag filter is set, the system shall apply it to the blocked task and count blockers on any board of the project, with or without the tag.
- **Type:** functional
- **Source:** scope.md C2
- **Acceptance criteria:**
  - Matches today's Blocked tile for the same filters.

### REQ-TT-019-03: Time spent blocked
- **Statement:** WHEN the Blockers tab is shown, the system shall show the median blocked days of the tasks of the sample (first done entry in the period) and the share of them that were ever blocked, and the drill shall list those tasks with their blocked days.
- **Type:** functional
- **Source:** scope.md C3
- **Acceptance criteria:**
  - Blocked days count from creation to the first done entry.
  - KPI `blocked_time` lists the sample tasks with days > 0; its length is the "ever blocked" count.
  - With an empty sample the tile shows "–".

### REQ-TT-019-04: Blocked over time
- **Statement:** WHEN the Blockers tab is shown, the system shall show for each week of the period the number of open tasks that were blocked at the end of that week, and a point shall open those tasks.
- **Type:** functional
- **Source:** TT-016 slice c
- **Acceptance criteria:**
  - The last point equals the existing Blocked tile for the same filters.
  - KPI `blocked_week` with `week=<monday>`.

### REQ-TT-019-05: Top blockers
- **Statement:** WHEN the Blockers tab is shown, the system shall list the open tasks that currently block at least one open task that passes the filters, sorted by the number they block (descending), then by the longest current blocked time they cause, and a row shall open the blocker.
- **Type:** functional
- **Source:** TT-016 slice c
- **Acceptance criteria:**
  - Each row shows the blocker's key, title, board, how many it blocks and the longest current interval in days.
  - KPI `top_blockers`; at most 20 rows shown, the drill lists all.

### REQ-TT-019-06: Numbers match their lists
- **Statement:** WHEN a person opens a blocked number or point, the system shall list the tasks behind it, and the list length shall equal the number shown.
- **Type:** data integrity
- **Source:** CLAUDE.md analytics rule; RISK-TT-019-02 mitigation
- **Acceptance criteria:**
  - Tested for `blocked_time`, `blocked_week` and `top_blockers`.

### REQ-TT-019-07: Only project admins
- **Statement:** IF a person who is not a project admin asks for the blocked numbers or their drill-downs, THEN the system shall refuse as for the existing analytics (404 for non-members, 403 for other roles).
- **Type:** security
- **Source:** CLAUDE.md analytics rule; RISK-TT-019-03 mitigation
- **Acceptance criteria:**
  - Checked in the service, tested per role.

### REQ-TT-019-08: Fast enough
- **Statement:** WHEN the project has 1,000 tasks and 10,000 activity rows, the system shall answer the blockers summary within 1 second.
- **Type:** usability
- **Source:** TT-009 performance budget; RISK-TT-019-04 mitigation
- **Acceptance criteria:**
  - Measured in the e2e timing test.
