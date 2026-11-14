---
title: "Risk analysis: TT-043"
summary: "Risk of TT-043: The hook silently skips a real checkout; Screenshots of another commit are posted."
type: "spec"
status: "done"
tags: ["spec", "tt-043"]
aliases: ["TT-043"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-043

_Status: G2 approved by the main session on the maintainer's behalf (2026-11-07). Class A screen._

### RISK-TT-043-01: The hook silently skips a real checkout
- **Category:** verification
- **Hazard / threat:** A branch whose checkout lacks `scripts/pre_push.py` (for example an old branch from before TT-035) is pushed without checks.
- **Control:** REQ-TT-043-01 (only a missing script skips; such a branch has no hook logic to run anyway, and CI still runs its jobs)
- **Residual risk:** acceptable.

### RISK-TT-043-02: Screenshots of another commit are posted
- **Category:** verification
- **Hazard / threat:** Without rerunning e2e, `make evidence` posts PNGs from an older run as this commit's evidence.
- **Control:** REQ-TT-043-02 (only PNGs written since the commit; none means stop and rerun)
- **Residual risk:** acceptable (a PNG written after the commit by a run of another checkout's tree is not possible: `e2e/evidence` belongs to this checkout).

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
