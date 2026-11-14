---
title: "Verification: TT-062"
summary: "Which test verified which requirement of TT-062, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-062"]
aliases: ["TT-062"]
related: []
updated: 2026-11-07
---

# Verification: TT-062

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-062-01 | REQ-TT-062-01 | `make check` (e2e `tests/app-logo.spec.ts` (dev); prod image checked by hand, see log.md) | 5c9a13e | 2026-11-07 | pass |
| TEST-TT-062-02 | REQ-TT-062-02 | `make check` (e2e `tests/app-logo.spec.ts` (evidence looked at)) | 5c9a13e | 2026-11-07 | pass |
| TEST-TT-062-03 | REQ-TT-062-03 | `make check` (e2e `tests/app-logo.spec.ts`) | 5c9a13e | 2026-11-07 | pass |
| TEST-TT-062-04 | REQ-TT-062-04 | `make check` (unit `tests/test_favicon.py`) | 5c9a13e | 2026-11-07 | pass |

`make check` on 5c9a13e: pytest 508 passed, ruff and `alembic check` clean, typecheck and build clean, unit 136 OK,
Playwright 218 passed.

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent); deviations from test-first
are recorded in log.md.

## Release review (G4)
G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
