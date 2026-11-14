---
title: "Risk analysis: TT-035"
summary: "Risk of TT-035: A change merges without browser tests; A path filter skips a job that was needed; e2e runs against the wrong stack or tree and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-035"]
aliases: ["TT-035"]
related: []
updated: 2026-11-06
---

# Risk analysis: TT-035

_Status: G2 approved (relayed, 2026-11-06). Class A screen._

### RISK-TT-035-01: A change merges without browser tests
- **Category:** verification
- **Hazard / threat:** e2e is no longer enforced on GitHub; a push with `--no-verify`, `SKIP_E2E=1`, a hook that is not installed, or a worktree from an older branch without `.githooks` merges a UI regression.
- **Sequence of events:** The developer or an agent skips the hook; CI is green without e2e.
- **Harm:** A broken UI is released. No data loss expected (backend tests still run in CI).
- **Severity:** moderate  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-035-06 (hook runs e2e by default), REQ-TT-035-09 (`make up` reminds when the hook is missing; `make check`), REQ-TT-035-10 (definition of done and G4 ask for `make check` and the evidence comment as proof). ADR-0011 records the trade-off.
- **Residual risk:** acceptable for a one-maintainer project (the maintainer accepted it in the ticket).

### RISK-TT-035-02: A path filter skips a job that was needed
- **Category:** verification
- **Hazard / threat:** A change outside `backend/` breaks the backend (e.g. `docker-compose.yml`, `.github/`), or the diff is wrong, and the job is skipped.
- **Control:** REQ-TT-035-03 (`.github/**` runs both; unknown diff runs both; `workflow_dispatch` runs both; unit-tested), REQ-TT-035-04
- **Residual risk:** acceptable (compose files are not used by the backend CI job).

### RISK-TT-035-03: e2e runs against the wrong stack or tree
- **Category:** data integrity / verification
- **Hazard / threat:** The hook in a worktree finds the maintainer's stack on 5173/8000 and tests it (false green, test data in the dev database), or a branch is pushed from a checkout where it is not `HEAD`.
- **Control:** REQ-TT-035-08 (this checkout's compose project, its own ports), REQ-TT-035-06 (refuses a ref that is not `HEAD`)
- **Residual risk:** acceptable.

### RISK-TT-035-04: The hook blocks or hangs
- **Category:** usability
- **Hazard / threat:** The stack never becomes healthy, Playwright is not installed, or a Claude Bash call times out at 10 minutes mid-push.
- **Control:** REQ-TT-035-08 (bounded wait, clear message), REQ-TT-035-07 (stops with the step named), REQ-TT-035-10 (Claude pushes with `run_in_background`; `--no-verify` documented)
- **Residual risk:** acceptable.

### RISK-TT-035-05: Cancelled or skipped runs hide a red result
- **Category:** verification
- **Hazard / threat:** `cancel-in-progress` cancels a run whose result was needed; a skipped job reads as success.
- **Control:** REQ-TT-035-02 (only older runs of the same ref are cancelled; the newest always completes), REQ-TT-035-04 (skips only through `if:` on the classifier's outputs)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
