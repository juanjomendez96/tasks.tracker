---
title: "Risk analysis: TT-049"
summary: "Risk of TT-049: A type error in the browser tests goes unnoticed again; The hook fails on a checkout without e2e dependencies."
type: "spec"
status: "done"
tags: ["spec", "tt-049"]
aliases: ["TT-049"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-049

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-049-01: A type error in the browser tests goes unnoticed again
- **Category:** verification
- **Hazard / threat:** A wrong type in a spec file hides a real mistake (here a possibly null URL), because nothing runs `tsc` on `e2e/`.
- **Control:** REQ-TT-049-01, REQ-TT-049-02
- **Residual risk:** acceptable (CI still does not check `e2e/`; the hook and `make check` do).

### RISK-TT-049-02: The hook fails on a checkout without e2e dependencies
- **Category:** verification
- **Hazard / threat:** `make typecheck` stops with "tsc: command not found" where `make e2e-install` was never run.
- **Control:** REQ-TT-049-02 (the hook runs `make e2e` after it, which needs the same install; the failure names the step)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
