---
title: "Risk analysis: TT-020"
summary: "Risk of TT-020: Board rows disagree with the page; Slow with many boards."
type: "spec"
status: "done"
tags: ["spec", "tt-020"]
aliases: ["TT-020"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-020

_Status: draft for gate G2. Class A screen._

### RISK-TT-020-01: Board rows disagree with the page
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A board's numbers are computed differently from the project-wide ones, or from their drill-down.
- **Sequence of events:** A separate per-board code path.
- **Harm:** Conflicting numbers; wrong conclusions. No data changes.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-020-02, REQ-TT-020-03
- **Residual risk:** acceptable. Rows reuse the same item lists split by board; tests check sums and drill-downs.

### RISK-TT-020-02: Slow with many boards
- **Category:** usability (performance)
- **Hazard / threat:** Computing every KPI once per board multiplies the work.
- **Sequence of events:** One context load per board.
- **Harm:** The Overview tab is slow.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-020-07
- **Residual risk:** acceptable. One context; items grouped by board in memory.

## Privacy screen (GDPR)
- **Personal data processed:** none new.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
