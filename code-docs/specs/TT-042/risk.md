---
title: "Risk analysis: TT-042"
summary: "Risk of TT-042: The hook blocks every push, so people skip it; A step loses a variable it needs."
type: "spec"
status: "done"
tags: ["spec", "tt-042"]
aliases: ["TT-042"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-042

_Status: approved at G2 (see log.md). Class A screen._

### RISK-TT-042-01: The hook blocks every push, so people skip it
- **Category:** verification
- **Hazard / threat:** The unit step fails for reasons unrelated to the change, so pushes go out with `--no-verify` and the browser tests stop guarding `main` (ADR-0011).
- **Sequence of events:** git exports `GIT_DIR` to the hook; the steps inherit it; tests that use temporary repositories act on the wrong one.
- **Harm:** Regressions reach a PR without the e2e suite having run.
- **Severity:** moderate  **Probability:** high (every push)  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-042-01, REQ-TT-042-02
- **Residual risk:** acceptable.

### RISK-TT-042-02: A step loses a variable it needs
- **Category:** regression
- **Hazard / threat:** Removing too much (for example `SKIP_E2E`, ports or `PATH`) changes what the steps do.
- **Control:** REQ-TT-042-01 (only the fixed list is removed; the test checks that the others pass through)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
