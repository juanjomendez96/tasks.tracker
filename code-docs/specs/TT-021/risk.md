---
title: "Risk analysis: TT-021"
summary: "Risk of TT-021: A forecast is read as a promise; The page becomes slow; Forecasts shown to people who may not see Analytics and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-021"]
aliases: ["TT-021"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-021

_Status: draft for gate G2. Class A screen._

### RISK-TT-021-01: A forecast is read as a promise
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A forecast built on little or unusual history is taken as a commitment.
- **Sequence of events:** One date is shown without its confidence, or with a handful of done tasks behind it.
- **Harm:** Wrong planning decisions; a milestone date moved for a bad reason.
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-021-04, REQ-TT-021-05, REQ-TT-021-11
- **Residual risk:** acceptable. Three percentiles, the history shown, explicit "too little history".

### RISK-TT-021-02: The page becomes slow
- **Category:** usability (performance)
- **Hazard / threat:** Many tasks left and low throughput make the simulation long.
- **Sequence of events:** 10,000 runs walk hundreds of days each on every page load.
- **Harm:** Analytics stops being usable.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-021-10, REQ-TT-021-05
- **Residual risk:** acceptable.

### RISK-TT-021-03: Forecasts shown to people who may not see Analytics
- **Category:** security (ISO 27001)
- **Hazard / threat:** The new route forgets the project-admin rule.
- **Sequence of events:** An editor or an outsider calls the endpoint directly.
- **Harm:** Project figures disclosed; low sensitivity.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-021-09
- **Residual risk:** acceptable.

### RISK-TT-021-04: Tests that pass or fail at random
- **Category:** data integrity (GxP screen)
- **Hazard / threat:** A random simulation makes assertions unstable.
- **Sequence of events:** Unseeded randomness in tests.
- **Harm:** Flaky CI hides real defects.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-021-03
- **Residual risk:** acceptable. Injected seed in every test.

## Privacy screen (GDPR)
- **Personal data processed:** none (task counts and dates).
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
