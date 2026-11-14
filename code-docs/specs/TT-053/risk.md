---
title: "Risk analysis: TT-053"
summary: "Risk of TT-053: A passing network error signs the person out; A misleading notice."
type: "spec"
status: "done"
tags: ["spec", "tt-053"]
aliases: ["TT-053"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-053

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-053-01: A passing network error signs the person out
- **Category:** usability
- **Hazard / threat:** errors other than 401 (a 5xx during a deploy, a dropped connection) end the session or stop retrying.
- **Sequence of events:** the retry rule or the sign-out check matches every error.
- **Harm:** the person signs in again for nothing, or sees errors a retry would have fixed.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-053-01 (only a 401 skips the retries and ends the session; other errors keep their retries)
- **Residual risk:** acceptable.

### RISK-TT-053-02: A misleading notice
- **Category:** usability
- **Hazard / threat:** "Your session ended" shows on a first visit or after a deliberate sign-out, so people think something went wrong.
- **Sequence of events:** the notice keyed to "me became null" instead of a refused request while signed in.
- **Harm:** confusion; people report a bug that is not there.
- **Severity:** negligible  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-053-02
- **Residual risk:** acceptable.
