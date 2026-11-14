---
title: "Risk analysis: TT-037"
summary: "Risk of TT-037: A drag or drop lands on the wrong date; Large roadmaps get slower or blank; The fix hides at one width and returns at another."
type: "spec"
status: "done"
tags: ["spec", "tt-037"]
aliases: ["TT-037"]
related: []
updated: 2026-11-06
---

# Risk analysis: TT-037

_Status: draft for gate G2. Class A screen._

### RISK-TT-037-01: A drag or drop lands on the wrong date
- **Category:** data integrity
- **Hazard / threat:** One part of the timeline (drag delta, drop position, header) keeps the base scale while the canvas uses the stretched one.
- **Sequence of events:** A component computes x from `PX_PER_DAY` instead of `layout.pxPerDay`.
- **Harm:** A task's start or due date is saved a few days off without anyone noticing.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-037-04 (one `layout` for everything; drag test at the stretched scale checks the saved date)
- **Residual risk:** acceptable.

### RISK-TT-037-02: Large roadmaps get slower or blank
- **Category:** performance
- **Hazard / threat:** Measuring the box re-renders the chart in a loop, or the canvas grows past what `pixelRatioFor` handles.
- **Sequence of events:** A resize observer feeding a size that changes the size it observes (a scrollbar appearing).
- **Harm:** The 500-task view slows down or flickers.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-037-02 (no change when the window is wide; a stretched canvas is never wider than the box), REQ-TT-037-03 (the observer reads the box's `clientWidth`, which the canvas does not change once it fits; the scale is stretched only, never shrunk); the TT-028 500-task test stays in the suite.
- **Residual risk:** acceptable.

### RISK-TT-037-03: The fix hides at one width and returns at another
- **Category:** verification
- **Hazard / threat:** The test only checks the default viewport, and the blank band comes back on wider screens.
- **Control:** REQ-TT-037-01 and REQ-TT-037-03 (checked at 1440 and 1920 px, all four zooms)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
