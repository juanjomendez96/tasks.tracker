---
title: "Risk analysis: TT-018"
summary: "Risk of TT-018: A number does not match its task list; Slow page on a long history; Analytics seen by the wrong people and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-018"]
aliases: ["TT-018"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-018

_Status: draft for gate G2. Class A screen._

### RISK-TT-018-01: A number does not match its task list
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A tile or bar shows a count that differs from the tasks opened behind it.
- **Sequence of events:** The number and the list are computed by different code paths.
- **Harm:** Wrong decisions about where work waits. No data changes.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-018-03, REQ-TT-018-05, REQ-TT-018-06, REQ-TT-018-09
- **Residual risk:** acceptable. Each number is the length of its list (existing rule), tested per KPI.

### RISK-TT-018-02: Slow page on a long history
- **Category:** usability (performance)
- **Hazard / threat:** Replaying every move for cumulative flow over 365 days is slow.
- **Sequence of events:** The page waits on the flow summary.
- **Harm:** People stop using the tab.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-018-11
- **Residual risk:** acceptable. One pass over the moves already loaded for the other KPIs; weekly points for long periods (B3).

### RISK-TT-018-03: Analytics seen by the wrong people
- **Category:** security (ISO 27001)
- **Hazard / threat:** A member who is not a project admin reads the flow numbers.
- **Sequence of events:** A new endpoint forgets the admin check.
- **Harm:** Disclosure of project work patterns.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-018-10
- **Residual risk:** acceptable.

### RISK-TT-018-04: Moves into deleted or renamed columns mislead
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** History refers to columns deleted or reordered since, so "backward" or time-in-column is wrong.
- **Sequence of events:** Positions are today's positions; deleted columns have no position.
- **Harm:** A rework count that is slightly off after a board reorganisation.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-018-06, REQ-TT-018-01
- **Residual risk:** acceptable. Deleted columns are shown as such and never count as backward; the limitation is stated in the tab's hint.

## Privacy screen (GDPR)
- **Personal data processed:** none beyond task data (no per-person numbers).
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
