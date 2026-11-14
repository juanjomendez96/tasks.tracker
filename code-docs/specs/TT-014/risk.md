---
title: "Risk analysis: TT-014"
summary: "Risk of TT-014: A column is deleted by mistake; Editing controls offered to people who may not use them."
type: "spec"
status: "done"
tags: ["spec", "tt-014"]
aliases: ["TT-014"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-014

_Status: draft for gate G2. Class A screen._

### RISK-TT-014-01: A column is deleted by mistake
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** One click on the board deletes a column and loses track of its tasks.
- **Sequence of events:** The delete action sits next to everyday buttons.
- **Harm:** Tasks moved somewhere unexpected. No task is ever deleted (server rule).
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-014-05
- **Residual risk:** acceptable.

### RISK-TT-014-02: Editing controls offered to people who may not use them
- **Category:** security (ISO 27001)
- **Hazard / threat:** Editors or reviewers see editing buttons that the server then refuses, or the UI is the only check.
- **Sequence of events:** The UI shows the buttons by mistake.
- **Harm:** Confusing errors; never a real change, since the server checks `administer`.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-014-06
- **Residual risk:** acceptable. The server rule (TT-007) is unchanged.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
