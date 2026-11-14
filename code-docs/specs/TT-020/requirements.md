---
title: "Requirements: TT-020"
summary: "Requirements of TT-020: One row per board; Rows add up to the page; Every number opens its tasks and 4 more."
type: "spec"
status: "done"
tags: ["spec", "tt-020"]
aliases: ["TT-020"]
related: []
updated: 2026-11-03
---

# Requirements: TT-020

_EARS wording. Status: draft for gate G2. Total: 7 requirements. A task belongs to the board of its current
column. Definitions of throughput, lead time, blocked and overdue are those of TT-009._

### REQ-TT-020-01: One row per board
- **Statement:** WHEN the KPIs are asked for without a board filter, the system shall return one row per board of the project, in board order, with: open tasks, done entries in the period, tasks in progress and the sum of their WIP limits (P3), columns over their limit, blocked tasks, overdue tasks, median lead time and rework rate (P1).
- **Type:** functional
- **Source:** TT-016 §6
- **Acceptance criteria:**
  - The tag filter and the period apply; a board without tasks has a row of zeros and no lead time.
  - With a board filter set, no rows are returned.

### REQ-TT-020-02: Rows add up to the page
- **Statement:** WHEN the board rows are returned, the open, done, blocked and overdue columns shall each add up to the project-wide number of the same filters.
- **Type:** data integrity
- **Source:** RISK-TT-020-01 control

### REQ-TT-020-03: Every number opens its tasks
- **Statement:** WHEN a number in the board table is opened, the drill-down shall list exactly the tasks behind it, which is the existing drill-down of that KPI with that board as filter.
- **Type:** data integrity
- **Source:** CLAUDE.md analytics rule; RISK-TT-020-01 control

### REQ-TT-020-04: A row filters the page
- **Statement:** WHEN a person clicks a board row outside its numbers, the page shall set the board filter to that board and stay on Overview.
- **Type:** usability
- **Source:** TT-016 §6
- **Acceptance criteria:**
  - The URL gets `board=<slug>`; the table disappears and the tiles show that board.

### REQ-TT-020-05: Subtask progress
- **Statement:** WHEN the KPIs are asked for, the system shall return the parents that pass the filters (P2), how many have all their subtasks in done columns with that share of all parents (none when there are no parents), and how many of those are still open themselves ("ready to close"), each with its drill-down.
- **Type:** functional
- **Source:** TT-016 §6
- **Acceptance criteria:**
  - A subtask counts wherever it sits; a subtask in a deleted or missing column is not done.
  - The period does not apply (current state).

### REQ-TT-020-06: Table and card on Overview
- **Statement:** WHILE the Overview tab shows a project without a board filter, the page shall show the board comparison table, and it shall always show the subtask progress card when the project has parents.
- **Type:** usability
- **Source:** TT-016 page layout
- **Acceptance criteria:**
  - The table is keyboard reachable; rows and numbers are buttons with clear names.

### REQ-TT-020-07: Fast enough with many boards
- **Statement:** WHEN the project has 1,000 tasks, 10,000 activity rows and 10 boards, the Overview tiles and table shall appear within 1 second.
- **Type:** usability
- **Source:** TT-009 performance budget; RISK-TT-020-02 control
