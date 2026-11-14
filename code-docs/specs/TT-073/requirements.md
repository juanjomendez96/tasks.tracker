---
title: "Requirements: TT-073"
summary: "Requirements of TT-073: Every dated task is on the roadmap; The window is the data's range; One zoom unit of margin and 14 more."
type: "spec"
status: "done"
tags: ["spec", "tt-073"]
aliases: ["TT-073"]
related: []
updated: 2026-11-13
---

# Requirements: TT-073

_One heading per requirement. Ids are `REQ-TT-073-NN` and never reused. EARS wording ("shall")._

Terms: the **window** is the date range the server returns; the **range** is the window plus the browser's
margin (REQ-03); the **view** is the part of the timeline visible in its box.

### REQ-TT-073-01: Every dated task is on the roadmap
- **Statement:** WHEN the roadmap is built (REST or MCP), the system shall return a bar for every task with a
  due date that matches the board, tag and milestone filters, whatever its dates.
- **Type:** functional
- **Source:** problem report (root cause 1)
- **Acceptance criteria:**
  - Tasks done 5 years ago, due 400 days ago, straddling today and 3 years ahead are all bars, with their own
    start and end (no clipping).

### REQ-TT-073-02: The window is the data's range
- **Statement:** The roadmap's `window` shall run from the earliest of today, every bar's start and every
  milestone's target date to the latest of today, every bar's end and every milestone's target date; the
  roadmap shall take no `months` parameter (REST, MCP) and the page shall have no Window select.
- **Type:** functional
- **Source:** D2, D3
- **Acceptance criteria:**
  - With no dated tasks and no milestones, the window is today to today.
  - A milestone after the last bar extends the window to it.
  - `get_roadmap` has no `months` argument; the page ignores `months=` in a URL.

### REQ-TT-073-03: One zoom unit of margin
- **Statement:** The timeline shall start at the first day of the zoom unit (a week from Monday; a month; a
  quarter) before the one holding the window's start, and end on the last day of the unit after the one
  holding the window's end; at Days zoom it shall start 7 days before the window's start and end 7 days after
  its end, so that no margin is shorter than 7 days.
- **Type:** functional
- **Source:** D2; the margin at Days set to a week at G2+G3 (2026-11-13)
- **Acceptance criteria:**
  - Model check per zoom, including a window over a year boundary and a one-day window; no margin is shorter
    than 7 days.

### REQ-TT-073-04: The scale has a ceiling
- **Statement:** The timeline shall keep its zoom's scale, stretched to fill a narrower box (REQ-TT-037-01 to
  03 stand), and IF that would make it wider than 8,000,000 px, THEN the scale shall shrink so that the
  timeline is 8,000,000 px wide.
- **Type:** reliability
- **Source:** RISK-TT-073-02 control (D4)
- **Acceptance criteria:**
  - Model check: Days over 10 years keeps 40 px a day; Days over 1,000 years is 8,000,000 px wide.

### REQ-TT-073-05: Only the visible part is drawn
- **Statement:** The timeline's canvas shall be the size of the view, never larger than the box beside the
  rail and under the header, drawn at the screen's pixel ratio, and WHEN the timeline scrolls (wheel,
  trackpad, scrollbar, keyboard, touch or drag) the canvas shall draw the days and rows of the new view,
  aligned with the rail rows and the header labels.
- **Type:** reliability
- **Source:** RISK-TT-073-03 control (D1); supersedes REQ-TT-028-03
- **Acceptance criteria:**
  - At every zoom, a long-range project: scrolled to the oldest end, the oldest bar is drawn at its rail
    row's height; scrolled to the newest end, so is the newest bar.
  - Days over the long range at device scale factor 2: the canvas is no wider than the box and has 2 canvas
    pixels per CSS pixel.
  - Model check: the items drawn for a view are only its rows and days, whatever the range.
  - On a phone, a swipe over the timeline scrolls it, also one that starts on a bar, and it changes no dates;
    the "Nothing is scheduled yet" note sits beside the phone's narrower rail.

### REQ-TT-073-06: Header labels follow the view
- **Statement:** The header shall label every day, week, month or quarter (by zoom, as REQ-TT-028-01) in the
  view, and shall hold only the labels within one box width of it.
- **Type:** performance
- **Source:** RISK-TT-073-03 control
- **Acceptance criteria:**
  - Days over the long range: the visible days are each labelled; the page holds labels for at most three
    box widths of days.

### REQ-TT-073-07: The view opens at today
- **Statement:** WHEN the roadmap opens or its zoom changes, the timeline shall scroll so that today is 120 px
  from the view's left edge, or as near as the range allows.
- **Type:** usability
- **Source:** task expected outcome
- **Acceptance criteria:**
  - At every zoom the Today marker is in view on opening.

### REQ-TT-073-08: A Today button
- **Statement:** WHEN the Today button above the timeline is pressed, the timeline shall scroll as in
  REQ-TT-073-07.
- **Type:** usability
- **Source:** task expected outcome (D5)
- **Acceptance criteria:**
  - Scrolled to the oldest end, Today brings the Today marker back into view.

### REQ-TT-073-09: A rail row brings its bar into view
- **Statement:** WHEN a task's row in the rail is clicked or receives focus and its bar is not entirely in the
  view, the timeline shall scroll so that the bar's start is 24 px from the view's left edge; a click shall
  still open the task.
- **Type:** usability
- **Source:** task expected outcome (D5)
- **Acceptance criteria:**
  - From today's view, focusing the oldest task's row brings its bar into view.

### REQ-TT-073-10: New data keeps the place
- **Statement:** WHEN the range or the scale changes while the zoom stays the same (a task added, moved or
  removed, a resize), the timeline shall keep the date that was at the view's left edge there.
- **Type:** usability
- **Source:** RISK-TT-073-04 control (D6)
- **Acceptance criteria:**
  - Scrolled to a date, a new task years before the oldest one extends the range and the same date stays at
    the left edge.

### REQ-TT-073-11: Drag the empty timeline to pan
- **Statement:** WHEN the empty part of the timeline is dragged with the mouse, the timeline shall scroll with
  the pointer, in both directions.
- **Type:** usability
- **Source:** task expected outcome (D5)
- **Acceptance criteria:**
  - A drag of 300 px to the right on an empty spot scrolls the view 300 px towards the past.

### REQ-TT-073-12: The pointer acts on the date under it
- **Statement:** At every scroll position, a hover, a click, a drag of a bar or its end, and a task dropped
  from Unscheduled shall act on the bar and the day under the pointer.
- **Type:** data integrity
- **Source:** RISK-TT-073-01 control
- **Acceptance criteria:**
  - Scrolled to the oldest end, hovering the oldest bar shows its card; dragging it one week later saves a
    start and due date one week later.

_REQ-TT-073-13 to 17 were added after the G4 review (2026-11-13), relayed by the main session; see log.md._

### REQ-TT-073-13: Plan dates lie between 1900 and 2199
- **Statement:** WHEN a task's start or due date or a milestone's target date is set (create or update, REST
  or MCP) to a day before 1900-01-01 or after 2199-12-31, the system shall refuse it with one `Invalid`,
  "Dates must be between 1900 and 2199", and shall check only the dates being set.
- **Type:** data integrity
- **Source:** RISK-TT-073-02 control (G4 review: one task due in 9999 forced about 2.7 px a day at every zoom)
- **Acceptance criteria:**
  - 9999-01-01, 2200-01-01, 1899-12-31 and 0026-11-20 (a two-digit year, drawn as 1926 by the browser) are
    refused on create and update, for tasks and milestones, REST and MCP; 1900-01-01 and 2199-12-31 are kept.
  - A task stored earlier with such a date can still be renamed, and its date fixed.
  - 300 years at Days (40 px a day) stay under the 8,000,000 px ceiling, which remains a backstop for old data.

### REQ-TT-073-14: `months` is refused where it could mislead
- **Statement:** WHEN `get_roadmap` is called with `months`, the MCP server shall refuse it with "months was
  removed: the roadmap returns every dated task"; the REST route and the page shall ignore it.
- **Type:** usability
- **Source:** RISK-TT-073-06 control (G4 review: the SDK drops unknown arguments silently)
- **Acceptance criteria:**
  - The tool's schema has no `months`; a call with it raises that `ToolError`.
  - A page URL with `months=` opens the whole range.

### REQ-TT-073-15: A drag survives a scroll
- **Statement:** WHEN the timeline scrolls during a bar drag, the dates saved shall be those the drag preview
  shows (the pointer's movement plus the scroll), and IF the range or the scale changes during a drag, THEN the
  drag shall end without saving.
- **Type:** data integrity
- **Source:** RISK-TT-073-01 control
- **Acceptance criteria:**
  - A bar dragged one day, then scrolled five days' width, then dropped, is saved six days later.

### REQ-TT-073-16: Redraws keep up with the pointer
- **Statement:** The timeline shall redraw at most once per animation frame, shall decide what is under the
  pointer (hover box, a press on a bar) from the box's current scroll position, and WHILE the pointer stays
  over a bar its hover box shall stay open across redraws.
- **Type:** usability
- **Source:** RISK-TT-073-01 control
- **Acceptance criteria:**
  - Model check: the bar under a point, at both ends of a long range.
  - Hovering a bar, a scroll that keeps it under the pointer keeps its hover box; one that takes it away
    closes it.

### REQ-TT-073-17: The leftmost period keeps its label
- **Statement:** WHILE any part of a labelled period (day, week, month or quarter) is at the view's left edge,
  its header label shall stay whole at the timeline's left edge, beside the rail.
- **Type:** usability
- **Source:** G4 review (a clipped "3" from "Nov 2023" in the phone screenshot)
- **Acceptance criteria:**
  - Scrolled to the middle of a month at Months, that month's label is whole and starts at the rail's edge,
    on a desktop and on a phone.
