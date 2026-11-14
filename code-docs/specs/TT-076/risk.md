---
title: "Risk analysis: TT-076"
summary: "Risk of TT-076: a transient failure creates a wrong branch or leaks state."
type: "spec"
status: "done"
tags: ["spec", "tt-076"]
aliases: ["TT-076"]
related: []
updated: 2026-11-13
---

# Risk analysis: TT-076

_Status: G2 approved 2026-11-13. Class A screen._

### RISK-TT-076-01: a transient failure creates a wrong branch or leaks state
- **Category:** tooling
- **Hazard / threat:** A network error is read as "first time"; a stray local branch blocks every later run; temp worktrees pile up.
- **Control:** REQ-TT-076-01, -02, -03
- **Residual risk:** acceptable. A genuine first run on a flaky network now stops and can be retried safely.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
