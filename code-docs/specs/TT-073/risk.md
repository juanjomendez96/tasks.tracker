---
title: "Risk analysis: TT-073"
summary: "Risk of TT-073: A drag saves the wrong dates; A mistyped year makes the timeline too wide to lay out; A long range or many rows give a blank, blurry or slow. and 4 more."
type: "spec"
status: "done"
tags: ["spec", "tt-073"]
aliases: ["TT-073"]
related: []
updated: 2026-11-13
---

# Risk analysis: TT-073

_One heading per risk. Every risk has a control that links a requirement, or `none (accepted: <reason>)`._

### RISK-TT-073-01: A drag saves the wrong dates
- **Category:** data integrity (GxP)
- **Hazard / threat:** once the canvas covers only the view, its pointer positions are relative to the view,
  not to the whole timeline.
- **Sequence of events:** a pointer position is read against the wrong origin; a dragged bar or a dropped
  task gets dates days or years away from where it was dropped.
- **Harm:** wrong plan dates, saved and recorded in the history.
- **Severity:** moderate  **Probability:** likely without a check  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-073-12, REQ-TT-073-15, REQ-TT-073-16
- **Residual risk:** acceptable: drags and drops are tested at a scrolled position, and during a scroll; a wrong drag is still one
  visible history row that can be undone.

### RISK-TT-073-02: A mistyped year makes the timeline too wide to lay out
- **Category:** data integrity (GxP)
- **Hazard / threat:** a due date such as 2999-01-01 makes the range centuries long.
- **Sequence of events:** at Days the timeline would be over 14 million px wide; browsers stop laying out
  elements near 17.9 million (Firefox) to 33.5 million px (Chromium, Safari).
- **Harm:** the far end, the mistyped task with it, cannot be reached or the page breaks.
- **Severity:** minor  **Probability:** occasional  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-073-13 (such dates are refused at the source), REQ-TT-073-04 (a backstop for older data)
- **Residual risk:** acceptable: a date between 1900 and 2199 keeps every zoom's scale; an older out-of-range
  date is drawn at a smaller scale and can be found and fixed.

### RISK-TT-073-03: A long range or many rows give a blank, blurry or slow timeline
- **Category:** data integrity (GxP)
- **Hazard / threat:** the TT-028 hazard, made likely by REQ-TT-073-01: the canvas or the header grows with
  the range.
- **Sequence of events:** the canvas exceeds the browser's limits and is blank, or is drawn at ratio 1 and
  blurry; or thousands of labels and ticks slow every scroll.
- **Harm:** planned work cannot be seen or checked.
- **Severity:** minor  **Probability:** likely  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-073-05, REQ-TT-073-06
- **Residual risk:** acceptable: what is drawn is bounded by the box, not by the range.

### RISK-TT-073-04: The view jumps when the data changes
- **Category:** data integrity (GxP)
- **Hazard / threat:** the range now follows the data, so its start moves when a task is added, moved or
  removed (also by someone else, through the live updates).
- **Sequence of events:** the content shifts under a fixed scroll position; the user, mid-task, sees another
  date under the pointer and drops or drags there.
- **Harm:** lost place; a task dated where the user did not mean.
- **Severity:** minor  **Probability:** occasional  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-073-10
- **Residual risk:** acceptable.

### RISK-TT-073-05: Larger roadmap responses
- **Category:** data integrity (GxP)
- **Hazard / threat:** without the 24-month cap, every dated task of the project is sent.
- **Sequence of events:** a project with thousands of dated tasks returns a larger response.
- **Harm:** a slower roadmap.
- **Severity:** negligible  **Probability:** occasional  **Risk before mitigation:** acceptable
- **Control:** none (accepted: the service already loads every task of the project in a fixed number of
  queries and sorts them in Python; only serialisation grows, linearly; drawing is bounded by REQ-TT-073-05)
- **Residual risk:** acceptable.

### RISK-TT-073-06: An MCP call with `months` fails
- **Category:** data integrity (GxP)
- **Hazard / threat:** `get_roadmap` loses its `months` argument.
- **Sequence of events:** a Claude session that remembers the old argument passes it.
- **Harm:** one refused call; Claude reads the tool's schema and retries.
- **Severity:** negligible  **Probability:** occasional  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-073-02, REQ-TT-073-14 (the call is refused with the reason; REST and the page ignore it)
- **Residual risk:** acceptable.

### RISK-TT-073-07: A swipe on a phone moves a task
- **Category:** data integrity (GxP)
- **Hazard / threat:** a touch that starts on a bar is read as the start of a bar drag.
- **Sequence of events:** a phone user swipes the timeline from a bar; the swipe drags the bar, or leaves a
  drag waiting for a later tap.
- **Harm:** a task's dates change without the user meaning it.
- **Severity:** moderate  **Probability:** occasional  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-073-05 (a swipe from a bar scrolls and changes no dates)
- **Residual risk:** acceptable: only a mouse drags a bar; a tap still opens it.

## Privacy screen (GDPR)
- **Personal data processed:** none new (task titles and keys, as before, to project admins only).
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
