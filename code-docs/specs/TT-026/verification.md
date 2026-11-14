---
title: "Verification: TT-026"
summary: "Which test verified which requirement of TT-026, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-026"]
aliases: ["TT-026"]
related: []
updated: 2026-11-03
---

# Verification: TT-026

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-026-01 | REQ-TT-026-01 | `docker compose exec api pytest tests/test_project_access.py` | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-02 | REQ-TT-026-02 | `docker compose exec api pytest tests/test_project_access.py` | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-03 | REQ-TT-026-03 | `docker compose exec api pytest tests/test_project_access.py` | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-04 | REQ-TT-026-04 | `docker compose exec api pytest tests/test_project_access.py` | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-05 | REQ-TT-026-05 | `docker compose exec api pytest tests/test_project_access.py` | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-06 | REQ-TT-026-06 | `docker compose exec api pytest tests/test_project_access.py` | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-05 | REQ-TT-026-05 | `make e2e` (tests/user-access.spec.ts), full suite twice | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-06 | REQ-TT-026-06 | `make e2e` (tests/user-access.spec.ts), full suite twice | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-07 | REQ-TT-026-07 | `make e2e` (tests/user-access.spec.ts), full suite twice | 617d8fd | 2026-11-03 | pass |
| TEST-TT-026-08 | REQ-TT-026-08 | `python3 -m unittest discover -s tests` (tests/test_docs_access.py) | 617d8fd | 2026-11-03 | pass |

## Independent review
Self-review against the requirements by the building agent (no separate reviewer agent was run):
- Backend tests for REQ-01..06 were written first and seen failing (6 failed) before the services changed; the e2e tests for REQ-05..07 were confirmed failing against main's frontend (3 failed) after the frontend was written, then passing; the docs test failed on the old docs.
- RISK-TT-026-01: `get_project_for_access` is used only in `services/memberships.py`; TEST-TT-026-02 checks the project, its boards, board view and analytics stay 404 without a role.
- Superseded rules: REQ-TT-007-38 and REQ-TT-012-02 (one admin) and REQ-TT-012-06 (visible projects only) carry notes; their tests were rewritten to the new rules, keeping their ids.
- Full backend suite 291 passed; ruff, `alembic check`, `tsc` and the 36 unit tests clean. Full Playwright suite 100/100, then 99/100 (the roadmap milestones test failed once and then passed 57/57 over 3 repeats of its spec; this change does not touch the roadmap).
- Evidence screenshots looked at: `last-admin-warning`, `access-every-project`, `new-project-no-admin`.

## Release review (G4)
Approved by the maintainer on 2026-11-03 ("approve it").
