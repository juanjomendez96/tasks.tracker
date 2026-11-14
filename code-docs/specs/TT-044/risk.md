---
title: "Risk analysis: TT-044"
summary: "Risk of TT-044: An admin's change is silently lost; The dialog sends a PATCH on every blur."
type: "spec"
status: "done"
tags: ["spec", "tt-044"]
aliases: ["TT-044"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-044

_Status: approved at G2 (see log.md). Class A screen._

### RISK-TT-044-01: An admin's change is silently lost
- **Category:** data integrity
- **Hazard / threat:** The dialog shows the field empty, but no request is sent, so the board keeps a WIP limit nobody wants.
- **Sequence of events:** set a limit, clear it before the board refetches (busy machine, slow network).
- **Harm:** Wrong WIP warnings on the board; the admin believes the limit is gone.
- **Severity:** minor  **Probability:** occasional  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-044-01
- **Residual risk:** acceptable.

### RISK-TT-044-02: The dialog sends a PATCH on every blur
- **Category:** regression
- **Hazard / threat:** Comparing with the wrong value sends a request (and a history row) for an unchanged limit.
- **Control:** REQ-TT-044-01 (an unchanged blur sends nothing; the test counts the PATCHes)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
