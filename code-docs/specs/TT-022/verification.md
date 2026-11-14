---
title: "Verification: TT-022"
summary: "Which test verified which requirement of TT-022, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-022"]
aliases: ["TT-022"]
related: []
updated: 2026-11-03
---

# Verification: TT-022

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-022-01 | REQ-TT-022-01 | `docker compose exec api pytest tests/test_export.py` | 015af99 | 2026-11-03 | pass |
| TEST-TT-022-02 | REQ-TT-022-02 | `docker compose exec api pytest tests/test_export.py` | 015af99 | 2026-11-03 | pass |
| TEST-TT-022-03 | REQ-TT-022-03 | `docker compose exec api pytest tests/test_export.py` | 97c88fe | 2026-11-03 | pass |
| TEST-TT-022-04 | REQ-TT-022-04 | `docker compose exec api pytest tests/test_export.py` | 97c88fe | 2026-11-03 | pass |
| TEST-TT-022-05 | REQ-TT-022-05 | `docker compose exec api pytest tests/test_export.py` | 015af99 | 2026-11-03 | pass |
| TEST-TT-022-06 | REQ-TT-022-06 | `make e2e` (tests/analytics-export.spec.ts), full suite twice | ce08791 | 2026-11-03 | pass |
| TEST-TT-022-07 | REQ-TT-022-07 | `make e2e` (tests/analytics-export.spec.ts), full suite twice | ce08791 | 2026-11-03 | pass |
| TEST-TT-022-08 | REQ-TT-022-08 | `docker compose exec api pytest tests/test_export.py` | 015af99 | 2026-11-03 | pass |

## Independent review
Self-review by the building agent: each test seen failing for the missing behaviour (after an empty `export` module was added so the failure was not an import error), then passing. Backend 276 passed; ruff, `alembic check` and `tsc` clean. Full Playwright suite on the tt-022 stack: run 1 94/95 (members.spec failed once), run 2 95/95.
- members.spec "a project admin adds members…" is flaky on `main` (from TT-012): after adding a member, `getByText(username)` can match both the member row and the picker's datalist option until the candidates refresh (1 of 5 repeats alone). Not caused by TT-022; left for a follow-up.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>

## After merging TT-017 (2026-11-03)
| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-022-01 | REQ-TT-022-01 | `make test` (tests/test_export.py, incl. TT-017 lists with group/days/bucket) | 0d8f8ca | 2026-11-03 | pass |
| TEST-TT-022-06 | REQ-TT-022-06 | `make e2e` (analytics-export.spec.ts: per-tab Export items with parameters), full suite twice 98/98 | 0d8f8ca | 2026-11-03 | pass |
