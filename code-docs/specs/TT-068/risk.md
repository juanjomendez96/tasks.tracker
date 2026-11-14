---
title: "Risk analysis: TT-068"
summary: "Risk of TT-068: Moving the blocks drops something they did; Cards squeezed or the page scrolls sideways; A folded group hides work the person needs and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-068"]
aliases: ["TT-068"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-068

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-068-01: Moving the blocks drops something they did
- **Category:** usability (regression)
- **Hazard / threat:** a drill-down, `numbers=`, Show more or a link stops working after the move.
- **Sequence of events:** blocks re-parented into the main column.
- **Harm:** numbers or activity no longer reachable from Home.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-068-01 (TT-065/TT-066's tests of those behaviours kept unchanged)
- **Residual risk:** acceptable.

### RISK-TT-068-02: Cards squeezed or the page scrolls sideways
- **Category:** usability
- **Hazard / threat:** two cards side by side in a narrow column, or a card wider than a phone.
- **Sequence of events:** a grid that follows only the viewport.
- **Harm:** truncated rows; the page frame moves (TT-052).
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-068-02 (one column below 1100px; 2 columns only when the main column itself is wide enough)
- **Residual risk:** acceptable.

### RISK-TT-068-03: A folded group hides work the person needs
- **Category:** usability
- **Hazard / threat:** an overdue task sits in a folded group or behind "Show more" and goes unnoticed; a tile seems to find nothing.
- **Sequence of events:** a group folded weeks ago, then a tile clicked.
- **Harm:** a missed due date.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-068-04 (the count stays on a folded heading), REQ-TT-068-06 (tiles open their groups); the strip above still counts overdue tasks.
- **Residual risk:** acceptable.

### RISK-TT-068-04: Stored folds break the page
- **Category:** reliability
- **Hazard / threat:** storage blocked, full or holding an old value.
- **Sequence of events:** private window, cleared site data, a hand-edited value.
- **Harm:** Home fails to render.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-068-04 (every storage access guarded; a bad value means the defaults)
- **Residual risk:** acceptable.
