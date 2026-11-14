---
title: "Requirements: TT-066"
summary: "Requirements of TT-066: Home reads top to bottom; A tile narrows My tasks; My tasks as dense rows with one Filters button and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-066"]
aliases: ["TT-066"]
related: []
updated: 2026-11-07
---

# Requirements: TT-066

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 4 requirements._

### REQ-TT-066-01: Home reads top to bottom
- **Statement:** WHEN a signed-in person opens `/` on a screen at least 1100px wide, the UI shall show a greeting with today's date and the actions New personal task and New idea, then the Needs attention strip across the page, then My tasks as the main column beside a side column of at most 360px holding My projects, My numbers, Ideas and Claude and Recent activity, in that order.
- **Type:** functional (UI)
- **Source:** ticket "Page header", "Right column"; scope D1, D5
- **Acceptance criteria:**
  - The regions come in that order; the side column is right of My tasks, at most 360px and narrower than it; Recent activity shows 5 entries and "Show n more".

### REQ-TT-066-02: A tile narrows My tasks
- **Statement:** WHEN the person clicks a tile of the Needs attention strip, the UI shall show only that tile's tasks in My tasks and keep the choice in the URL, and WHEN they click it again the UI shall show every task.
- **Type:** functional (UI)
- **Source:** ticket "Needs attention strip"; scope D2; TT-057
- **Acceptance criteria:**
  - Overdue shows the overdue task and hides one due this week, survives a reload, and a second click clears `attention`.

### REQ-TT-066-03: My tasks as dense rows with one Filters button
- **Statement:** WHILE Home is shown, the UI shall list My tasks as one row per task (priority, key, title, due date, assignee, column picker that marks refused columns) under small group headings, with one toolbar of grouping, Show and a Filters button that opens the filters in a popover and shows how many are active, and never the full filter bar in the page.
- **Type:** functional (UI)
- **Source:** ticket "Main column"; scope D3, D4
- **Acceptance criteria:**
  - No search field until Filters is opened; a search and a priority make the button say `Filters · 2`; Escape and a click outside close the popover; a row opens the task dialog; everything TT-064's To do test checked still holds.

### REQ-TT-066-04: Home on a phone
- **Statement:** WHILE the viewport is narrower than 768px, the UI shall show the strip, My tasks and the side blocks in one column, the strip scrolling inside itself, without the page scrolling sideways.
- **Type:** functional (UI)
- **Source:** ticket "Responsive"; scope D6; TT-052
- **Acceptance criteria:**
  - The blocks are one under the other; the strip's list is wider than its box and scrolling it leaves the page at x = 0; Filters opens the sheet.
