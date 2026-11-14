---
title: "Requirements: TT-029"
summary: "Requirements of TT-029: Bars carry their status; A bar is drawn in its status colour; Hover box and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-029"]
aliases: ["TT-029"]
related: []
updated: 2026-11-04
---

# Requirements: TT-029

_EARS wording. Status: draft for gate G2. Total: 5 requirements._

### REQ-TT-029-01: Bars carry their status
- **Statement:** The roadmap API shall give each bar its column's colour (or none) and the column's position among its board's columns.
- **Type:** interface
- **Source:** scope.md D1
- **Acceptance criteria:**
  - A bar in the board's third column has `status_rank` 2; its `status_color` is the column's colour, or null when unset.

### REQ-TT-029-02: A bar is drawn in its status colour
- **Statement:** The roadmap shall draw each bar in its status colour: the column's colour when set, else grey for the board's first column, green for a done column, and a distinct colour from a fixed ramp for each column between; never by priority.
- **Type:** functional
- **Source:** scope.md D1
- **Acceptance criteria:**
  - Two tasks with the same priority in different columns get different colours; two tasks with different priorities in the same column get the same colour.
  - A column with a colour set draws its bars in that colour.

### REQ-TT-029-03: Hover box
- **Statement:** WHEN the pointer is over a bar, or over or focused on its row in the rail, the roadmap shall show a box with the task's key, title, status, priority, start and due dates, milestone, board and its flags (overdue, starts before a blocker is finished, done), and hide it when the pointer or focus leaves.
- **Type:** functional
- **Source:** scope.md D2
- **Acceptance criteria:**
  - Hovering a bar shows the box with those values; moving away hides it.
  - Focusing the row with the keyboard shows the same box.

### REQ-TT-029-04: Status legend
- **Statement:** The roadmap shall show, above the timeline, one chip per status drawn on it, in the bar colour, in board column order.
- **Type:** functional
- **Source:** scope.md D3
- **Acceptance criteria:**
  - The legend lists exactly the statuses of the drawn bars, each in its bar colour.

### REQ-TT-029-05: The collapsed sidebar opens while hovered
- **Statement:** WHILE the sidebar is collapsed on a screen whose pointer can hover, WHEN the pointer rests on it, the sidebar shall open over the page without moving the page, and it shall collapse again when the pointer leaves, without changing the remembered choice.
- **Type:** functional
- **Source:** scope.md D4
- **Acceptance criteria:**
  - Hovering the collapsed rail shows the project names; the main content does not move.
  - Leaving collapses it; after a reload it is still collapsed.
  - The expand button pins it open as before; on a phone hovering is not used.
