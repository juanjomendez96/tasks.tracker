---
title: "Risk analysis: TT-039"
summary: "Risk of TT-039: Workers wipe each other's data; Flaky browser tests; The machine or CI is overloaded and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-039"]
aliases: ["TT-039"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-039

_Status: G2 approved by the main session on the maintainer's behalf (2026-11-07). Class A screen._

### RISK-TT-039-01: Workers wipe each other's data
- **Category:** verification
- **Hazard / threat:** Backend workers share `tracker_test` and one worker's `DROP SCHEMA` or `TRUNCATE` deletes another's rows, giving random failures or false greens.
- **Control:** REQ-TT-039-01 (one database per worker, name checked)
- **Residual risk:** acceptable.

### RISK-TT-039-02: Flaky browser tests
- **Category:** verification
- **Hazard / threat:** Spec files running at the same time share global state (account names, project keys, the bootstrap admin's one-time codes, Claude session links) or time limits (`analytics.spec.ts` asserts pages within a second), and fail at random; a flaky pre-push hook is soon bypassed with `--no-verify`.
- **Control:** REQ-TT-039-03 (files keep their own order; the suite must pass three times in a row), REQ-TT-039-04 (concurrent project keys)
- **Residual risk:** acceptable; any later flake is fixed at its cause or the file is marked serial with a reason.

### RISK-TT-039-03: The machine or CI is overloaded
- **Category:** usability
- **Hazard / threat:** Too many workers exhaust Postgres connections (100) or a laptop running several stacks; CI gets slower.
- **Control:** REQ-TT-039-02 (at most 4 backend workers; 2 on the CI runner), REQ-TT-039-03 (4 browser workers), both overridable
- **Residual risk:** acceptable.

### RISK-TT-039-04: The advisory lock blocks project creation
- **Category:** availability
- **Hazard / threat:** The lock in `create_project` is held too long or never released.
- **Control:** REQ-TT-039-04 (transaction-scoped lock: released at commit or rollback; project creation is rare and short)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
