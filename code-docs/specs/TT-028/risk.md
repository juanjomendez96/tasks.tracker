---
title: "Risk analysis: TT-028"
summary: "Risk of TT-028: A blank roadmap on a wide Days window; A drag at Days saves the wrong dates."
type: "spec"
status: "done"
tags: ["spec", "tt-028"]
aliases: ["TT-028"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-028

_Status: draft for gate G2. Class A screen._

### RISK-TT-028-01: A blank roadmap on a wide Days window
- **Category:** availability
- **Hazard / threat:** At Days over 12 or 24 months on a high-density screen, the canvas is wider than the browser allows and draws nothing.
- **Sequence of events:** Admin picks Days with a long window on a retina screen; the backing canvas passes 32,767 px or 268 M px.
- **Harm:** The roadmap looks empty; the plan cannot be read until the zoom changes. No data changes.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-028-03
- **Residual risk:** acceptable (slightly softer drawing on those screens at that size).

### RISK-TT-028-02: A drag at Days saves the wrong dates
- **Category:** data integrity
- **Hazard / threat:** The drag uses a different scale from the drawing, so the saved dates differ from where the bar was dropped.
- **Sequence of events:** Drag at Days; days computed with another zoom's px per day.
- **Harm:** Wrong start or due date saved (visible in the history, can be undone).
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-028-02
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
