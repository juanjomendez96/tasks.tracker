---
title: "Verification: TT-050"
summary: "Which test verified which requirement of TT-050, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-050"]
aliases: ["TT-050"]
related: []
updated: 2026-11-07
---

# Verification: TT-050

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first (2026-11-07): `test_cpu_seconds_counts_work_not_waiting` failed with NameError (no `cpu_seconds`).

Full suite on e39796d (2026-11-07): `make check` on stack `tt-049` (pytest 473 passed; ruff; alembic check; typecheck of frontend and e2e; build; unittest 130 OK; Playwright 164 passed).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-050-01 | REQ-TT-050-01 | `pytest tests/test_forecast.py` (inside `make check`, 4 workers; also `-n 0 -s`: 0.119/0.059/0.097 s CPU, 0.130/0.069/0.107 s wall) | e39796d | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- Not reproducible on demand: the CI flake needs a loaded 2 vCPU runner; the fix is shown by the helper's test (waiting costs no measured time).
- Postgres time is not counted (RISK-TT-050-01). Accepted; the browser timing test covers end to end.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
