---
title: "Risk analysis: TT-019"
summary: "Risk of TT-019: Blocked time computed wrongly from incomplete history; A number does not match its task list; Analytics seen by the wrong people and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-019"]
aliases: ["TT-019"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-019

_Status: draft for gate G2. Class A screen._

### RISK-TT-019-01: Blocked time computed wrongly from incomplete history
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** Removed links do not record their kind, deleted blockers lose their history, and old links have no `linked` row.
- **Sequence of events:** The replay starts or ends an interval at the wrong time.
- **Harm:** Blocked days slightly off. No data changes.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-019-01
- **Residual risk:** acceptable. Each edge case has a stated rule and a test; the limitation of C4 is shown in the tab's hint.

### RISK-TT-019-02: A number does not match its task list
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A tile or point shows a count that differs from the tasks behind it.
- **Sequence of events:** Number and list come from different code.
- **Harm:** Wrong conclusions about blockers.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-019-06
- **Residual risk:** acceptable.

### RISK-TT-019-03: Analytics seen by the wrong people
- **Category:** security (ISO 27001)
- **Hazard / threat:** A member who is not a project admin reads the blocked numbers.
- **Sequence of events:** The new endpoint forgets the admin check.
- **Harm:** Disclosure of project work patterns.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-019-07
- **Residual risk:** acceptable.

### RISK-TT-019-04: Slow replay of link history
- **Category:** usability (performance)
- **Hazard / threat:** Replaying links and blockers' moves for every task is slow on a large project.
- **Sequence of events:** One query per task, or a quadratic replay.
- **Harm:** A slow tab.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-019-08
- **Residual risk:** acceptable. One query for link rows, one for deleted rows; the moves are already loaded.

## Privacy screen (GDPR)
- **Personal data processed:** none beyond task data.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
