---
title: "Requirements: TT-037"
summary: "Requirements of TT-037: The plot fills the box; Wide windows keep their scale and scroll; The scale follows the box and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-037"]
aliases: ["TT-037"]
related: []
updated: 2026-11-06
---

# Requirements: TT-037

_EARS wording. Status: draft for gate G2. Total: 4 requirements._

### REQ-TT-037-01: The plot fills the box
- **Statement:** WHERE the roadmap's window at the zoom's base scale (`PX_PER_DAY`) is narrower than the timeline area of its scrolling box (the box's inner width minus the task rail), the roadmap shall widen the scale so that the plot, the header and the chart are exactly as wide as that area, at every zoom.
- **Type:** functional (usability)
- **Source:** ticket, Expected; scope.md D1
- **Acceptance criteria:**
  - Quarters with 3 and 6 months, and Months with 3 months, at 1440 × 900: the timeline's width equals the box's inner width minus 232 px (± 1 px), and the chart canvas is as wide as the timeline.
  - `data-px-per-day` is greater than the base scale in those cases.

### REQ-TT-037-02: Wide windows keep their scale and scroll
- **Statement:** WHERE the window at the base scale is at least as wide as the timeline area, the roadmap shall keep the base scale (40, 16, 6 or 2.4 px per day) and scroll horizontally as today.
- **Type:** functional
- **Source:** ticket, Expected; TT-028 (500 tasks, pixel ratio)
- **Acceptance criteria:**
  - Days and Weeks at every window, and Quarters at 24 months: `data-px-per-day` is the base value and the box scrolls (`scrollWidth > clientWidth`).
  - The existing TT-010, TT-028 and TT-029 roadmap tests pass unchanged.

### REQ-TT-037-03: The scale follows the box
- **Statement:** WHEN the scrolling box changes width (window resize, sidebar collapsed or expanded), the roadmap shall recompute the scale so that REQ-TT-037-01 and 02 still hold.
- **Type:** functional
- **Source:** ticket, Expected
- **Acceptance criteria:**
  - At Quarters, 6 months, widening the viewport from 1440 to 1920 px widens the timeline to the new area with no blank band; narrowing it back restores the 1440 px result.

### REQ-TT-037-04: Everything on the plot follows the stretched scale
- **Statement:** WHILE the scale is stretched, the header labels, milestone chips and lines, the today line and pill, the bars and their hover box, dragging a bar and dropping an unscheduled task shall use the same scale, so a date sits at the same x in the header and on the canvas and a drag of N days' width moves the bar N days.
- **Type:** functional
- **Source:** ticket, Expected ("lanes, milestones, today line, bars and drag keep working")
- **Acceptance criteria:**
  - At Quarters, 6 months: the Today pill's centre is at `xOf(today + 0.5)` for the stretched scale (± 1 px), and a milestone chip's left at its date.
  - Dragging a bar's end by 10 days' width at the stretched scale changes its due date by 10 days (one PATCH).
