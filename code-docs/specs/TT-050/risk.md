---
title: "Risk analysis: TT-050"
summary: "Risk of TT-050: The guard stops catching a slow forecast; The test still flakes in CI."
type: "spec"
status: "done"
tags: ["spec", "tt-050"]
aliases: ["TT-050"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-050

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-050-01: The guard stops catching a slow forecast
- **Category:** verification
- **Hazard / threat:** CPU time leaves out Postgres's own time, so a forecast made slow by a bad query (for example a missing index) would pass the guard.
- **Control:** REQ-TT-050-01 (the Python side, where the forecast's work and its earlier regressions are, is still guarded at 3 s; TT-021's 1 s budget is still shown end to end by the browser timing test)
- **Residual risk:** acceptable.

### RISK-TT-050-02: The test still flakes in CI
- **Category:** verification
- **Hazard / threat:** CPU time also grows a little under contention (caches, frequency), and a flaky rerun costs CI minutes.
- **Control:** REQ-TT-050-01 (contention adds a few percent of CPU time, not the 10x between 0.4 s and 4.8 s)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
